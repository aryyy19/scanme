import puppeteer from "puppeteer-core";
import { tmpdir } from "node:os";
import { join } from "node:path";

const baseUrl = process.env.SCANME_TEST_URL || "http://127.0.0.1:5173";

const browser = await puppeteer.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
  args: ["--no-sandbox"],
});
try {
  const code = "a".repeat(32);
  const routes = [
    { path: "/", role: null },
    { path: "/login", role: null },
    { path: "/register", role: null },
    { path: "/scan-couple", role: null },
    { path: "/dashboard", role: "customer" },
    { path: "/dashboard/" + code, role: "customer" },
    { path: "/admin", role: "admin" },
  ];
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    for (const route of routes) {
      const page = await browser.newPage();
      await page.setViewport({
        width,
        height: 900,
        deviceScaleFactor: 1,
        isMobile: width < 768,
        hasTouch: width < 768,
      });
      if (route.role)
        await page.evaluateOnNewDocument(() =>
          localStorage.setItem("scanme_token", "visual-test-token"),
        );
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (!path.startsWith("/api/")) return request.continue();
        const body =
          path === "/api/me"
            ? { id: 1, name: "Pengguna", role: route.role }
            : path === "/api/my-codes"
              ? [{ id: 1, code, type: "regular", page: { title: "Kenangan" } }]
              : path.startsWith("/api/my-codes/")
                ? {
                    id: 1,
                    code,
                    type: "regular",
                    page: {
                      id: 1,
                      title: "Kenangan",
                      description: "",
                      is_published: false,
                      contents: [],
                    },
                  }
                : path === "/api/admin/codes"
                  ? { data: [] }
                  : { data: [] };
        request.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(body),
        });
      });
      await page.goto(baseUrl + route.path, { waitUntil: "networkidle2" });
      const result = await page.evaluate(() => ({
        viewport: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        title: document.title,
        heading: document.querySelector("h1")?.textContent,
      }));
      if (route.path === "/" && (width === 375 || width === 1440))
        await page.screenshot({
          path: join(tmpdir(), `scanme-responsive-${width}.png`),
          fullPage: true,
        });
      if (
        width === 375 &&
        ["/dashboard", "/admin", "/dashboard/" + code].includes(route.path)
      )
        await page.screenshot({
          path: join(
            tmpdir(),
            `scanme-workflow-${route.path.split("/")[1]}${route.path.includes(code) ? "-editor" : ""}.png`,
          ),
          fullPage: true,
        });
      const pass = result.viewport === width && result.scrollWidth <= width && !!result.heading;
      console.log(
        JSON.stringify({ width, route: route.path, ...result, pass }),
      );
      if (!pass) process.exitCode = 1;
      await page.close();
    }
  }
} finally {
  await browser.close();
}
