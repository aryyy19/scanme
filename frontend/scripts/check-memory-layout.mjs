import puppeteer from "puppeteer-core";
import { tmpdir } from "node:os";
import { join } from "node:path";

const baseUrl = process.env.SCANME_TEST_URL || "http://127.0.0.1:5173";
const code = "a".repeat(32);
const landscape = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600"><rect width="1200" height="600" fill="#b9cabc"/><circle cx="850" cy="170" r="135" fill="#e8dcc3"/><path d="M0 500Q250 220 500 480T1200 400V600H0" fill="#6c8a74"/></svg>`;
const portrait = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="900" viewBox="0 0 500 900"><rect width="500" height="900" fill="#e4d6c3"/><circle cx="260" cy="320" r="190" fill="#a8b5a2"/><rect y="650" width="500" height="250" fill="#8b6f62"/></svg>`;
const browser = await puppeteer.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
  args: ["--no-sandbox"],
});
try {
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    const page = await browser.newPage();
    await page.setViewport({
      width,
      height: 900,
      deviceScaleFactor: 1,
      isMobile: width < 768,
      hasTouch: width < 768,
    });
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path === `/api/public/${code}`)
        return request.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            status: "published",
            page: {
              id: 1,
              title: "Kenangan Bersama di Hari yang Cerah",
              description:
                "Cerita kecil yang ingin selalu kami ingat. Foto, catatan, dan momen yang terasa dekat setiap kali dibuka.",
              cover_image: "cover.svg",
              contents: [
                { id: 10, type: "image", title: "Foto pertama" },
                { id: 11, type: "image", title: "Foto kedua" },
                {
                  id: 12,
                  type: "text",
                  title: "Sebuah cerita",
                  content: "Kami menyimpan cerita ini untuk dikenang bersama.",
                },
                {
                  id: 13,
                  type: "link",
                  title: "Lihat lokasi",
                  content: "https://example.com/kenangan",
                },
                { id: 14, type: "document", title: "Surat kenangan.pdf" },
                { id: 15, type: "video", title: "Video kenangan" },
              ],
            },
          }),
        });
      if (path === "/api/cover/1" || path === "/api/media/10")
        return request.respond({
          status: 200,
          contentType: "image/svg+xml",
          body: landscape,
        });
      if (path === "/api/media/11")
        return request.respond({
          status: 200,
          contentType: "image/svg+xml",
          body: portrait,
        });
      if (path === "/api/media/14")
        return request.respond({
          status: 200,
          contentType: "application/pdf",
          body: "%PDF-1.4\n%%EOF",
        });
      if (path === "/api/media/15")
        return request.respond({
          status: 200,
          contentType: "video/mp4",
          body: "",
        });
      request.continue();
    });
    await page.goto(baseUrl + "/m/" + code, { waitUntil: "networkidle2" });
    await page.waitForSelector(".memory-page");
    const result = await page.evaluate(() => ({
      viewport: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      coverHeight: Math.round(
        document.querySelector(".memory-cover-frame").getBoundingClientRect()
          .height,
      ),
      galleryColumns: getComputedStyle(
        document.querySelector(".memory-gallery"),
      ).gridTemplateColumns.split(" ").length,
      photoCount: document.querySelectorAll(".memory-photo-card").length,
      heading: document.querySelector("h1")?.textContent,
    }));
    const pass =
      result.scrollWidth <= result.viewport &&
      result.coverHeight <= 520 &&
      result.photoCount === 2;
    if (width === 375 || width === 1440)
      await page.screenshot({
        path: join(tmpdir(), `scanme-memory-${width}.png`),
        fullPage: true,
      });
    console.log(JSON.stringify({ width, ...result, pass }));
    if (!pass) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
}
