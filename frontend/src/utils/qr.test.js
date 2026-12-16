import test from "node:test";
import assert from "node:assert/strict";
import jsQR from "jsqr";
import { createQr, splitQr, samplePiece, decodeJoined } from "./qr.js";

function raster(piece) {
  const scale = 12,
    width = (piece[0].length + 10) * scale,
    height = (piece.length + 10) * scale;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  piece.forEach((row, y) =>
    row.forEach((v, x) => {
      if (!v) return;
      for (let py = 0; py < scale; py++)
        for (let px = 0; px < scale; px++) {
          const i = (((y + 5) * scale + py) * width + (x + 5) * scale + px) * 4;
          data[i] = data[i + 1] = data[i + 2] = 0;
        }
    }),
  );
  return { width, height, data };
}

test("dua potongan raster disampel, digabung, dan didekode; satu potongan gagal", () => {
  const url =
    "https://scanme.example/s/abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUV";
  const [a, b] = splitQr(createQr(url));
  const sampledA = samplePiece(raster(a), 57, 29);
  const sampledB = samplePiece(raster(b), 57, 28);
  assert.deepEqual(sampledA, a);
  assert.deepEqual(sampledB, b);
  assert.equal(decodeJoined(sampledA, sampledB), url);
  const imageA = raster(a);
  const imageB = raster(b);
  assert.equal(jsQR(imageA.data, imageA.width, imageA.height), null);
  assert.equal(jsQR(imageB.data, imageB.width, imageB.height), null);
  assert.equal(
    decodeJoined(
      sampledA,
      Array.from({ length: 28 }, () => Array(57).fill(0)),
    ),
    null,
  );
});
