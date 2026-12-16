import puppeteer from "puppeteer-core";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const code = "a".repeat(32);
const baseUrl = process.env.SCANME_TEST_URL || "http://127.0.0.1:5173";
const dir = mkdtempSync(join(tmpdir(), "scanme-download-"));
const browser = await puppeteer.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  const client = await page.createCDPSession();
  await client.send("Page.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: dir,
  });
  await page.evaluateOnNewDocument(() =>
    localStorage.setItem("scanme_token", "test-token"),
  );
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === "/api/me")
      return request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: 1, name: "Admin", role: "admin" }),
      });
    if (path === "/api/admin/codes")
      return request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          last_page: 1,
          data: [
            {
              id: 1,
              code,
              type: "regular",
              is_active: true,
              claim_enabled: true,
              print_url: `http://localhost:5173/m/${code}`,
            },
          ],
        }),
      });
    if (path === "/api/admin/summary")
      return request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ total: 1, regular: 1, couple: 0, claimed: 0, unclaimed: 1, customers: 0 }) });
    if (path === "/api/admin/users")
      return request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    request.continue();
  });
  await page.goto(baseUrl + "/admin", { waitUntil: "networkidle2" });
  await page.evaluate(() => [...document.querySelectorAll("button")].find(button => button.textContent.trim() === "Kelola QR Code")?.click());
  await page.waitForSelector("button");
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((button) => button.textContent.includes("Detail & unduh"))
      .click(),
  );
  await page.waitForSelector("img[alt='QR utuh']");
  const buttons = await page.$$("button");
  const fileButtons = [];
  for (const button of buttons) {
    const name = await button.evaluate((node) => node.textContent.trim());
    if (name === "Unduh PNG" || name === "Unduh SVG") fileButtons.push({ name: name.replace("Unduh ", ""), button });
  }
  if (fileButtons.length !== 2)
    throw new Error("Tombol unduh tidak ditemukan.");
  for (const { name, button } of fileButtons) {
    if (await button.evaluate((node) => node.disabled))
      throw new Error(`Tombol ${name} masih dinonaktifkan.`);
    await button.click();
    const suffix = name.toLowerCase();
    for (
      let i = 0;
      i < 30 && !readdirSync(dir).some((f) => f.endsWith("." + suffix));
      i++
    )
      await new Promise((resolve) => setTimeout(resolve, 100));
    if (!readdirSync(dir).some((f) => f.endsWith("." + suffix)))
      throw new Error(`File ${name} tidak terunduh.`);
  }
  const files = readdirSync(dir);
  const png = readFileSync(
    join(
      dir,
      files.find((f) => f.endsWith(".png")),
    ),
  );
  const svg = readFileSync(
    join(
      dir,
      files.find((f) => f.endsWith(".svg")),
    ),
    "utf8",
  );
  if (
    png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
    !svg.startsWith("<svg")
  )
    throw new Error("Format file unduhan tidak valid.");
  console.log(
    JSON.stringify({
      downloaded: files.map((f) => f.split(".").at(-1)),
      localUrl: true,
      valid: true,
    }),
  );
  await page.close();
} finally {
  await browser.close();
  for (const file of readdirSync(dir)) unlinkSync(join(dir, file));
  rmdirSync(dir);
}
