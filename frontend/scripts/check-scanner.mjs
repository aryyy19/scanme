import puppeteer from "puppeteer-core";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createQr, splitQr, qrSvg } from "../src/utils/qr.js";

const secret = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUV";
const baseUrl = process.env.SCANME_TEST_URL || "http://127.0.0.1:5173";
const [a, b] = splitQr(createQr("https://scanme.example/s/" + secret));
const dir = mkdtempSync(join(tmpdir(), "scanme-test-"));
const files = [join(dir, "a.svg"), join(dir, "b.svg")];
writeFileSync(files[0], qrSvg(a, true));
writeFileSync(files[1], qrSvg(b, true));
const browser = await puppeteer.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
  args: ["--no-sandbox"],
});
let unlocked = false;
try {
  const page = await browser.newPage();
  await page.setViewport({
    width: 375,
    height: 850,
    isMobile: true,
    hasTouch: true,
  });
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    if (request.url().endsWith("/api/couple/unlock")) {
      unlocked = JSON.parse(request.postData()).secret === secret;
      request.respond({
        status: unlocked ? 200 : 404,
        contentType: "application/json",
        body: JSON.stringify({
          code: "test",
          access_token: "temporary-test-token",
        }),
      });
    } else if (request.url().endsWith("/api/public/test"))
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "unclaimed",
          type: "couple",
          claim_enabled: true,
        }),
      });
    else request.continue();
  });
  await page.goto(baseUrl + "/scan-couple", {
    waitUntil: "networkidle2",
  });
  for (const file of files) {
    await (await page.$("input[type=file]")).uploadFile(file);
    await page.waitForSelector('img[alt="Potongan QR yang akan diproses"]');
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent.includes("Gunakan seluruh gambar"))
        .click(),
    );
    await new Promise((r) => setTimeout(r, 800));
  }
  await page.waitForFunction(() => location.pathname === "/m/test", {
    timeout: 10000,
  });
  console.log(
    JSON.stringify({
      reconstructedAndUnlocked: unlocked,
      path: new URL(page.url()).pathname,
    }),
  );
  if (!unlocked) process.exitCode = 1;
  await page.close();
} finally {
  await browser.close();
  files.forEach(unlinkSync);
  rmdirSync(dir);
}
