import QRCode from "qrcode";
import jsQR from "jsqr";

export const QUIET = 4;

// A single version-10 QR matrix is split after row 29, on a module boundary.
export function createQr(url) {
  const qr = QRCode.create(url, { version: 10, errorCorrectionLevel: "H" });
  const size = qr.modules.size;
  const matrix = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => (qr.modules.get(x, y) ? 1 : 0)),
  );
  return matrix;
}

export function splitQr(matrix) {
  const cut = Math.ceil(matrix.length / 2);
  return [matrix.slice(0, cut), matrix.slice(cut)];
}

export function qrSvg(matrix, piece = false, showLogo = true) {
  const w = matrix[0].length + QUIET * 2 + (piece ? 2 : 0);
  const h = matrix.length + QUIET * 2 + (piece ? 2 : 0);
  const offset = QUIET + (piece ? 1 : 0);
  const cells = matrix.flatMap((row, y) =>
    row.flatMap((v, x) =>
      v
        ? `<rect x="${x + offset}" y="${y + offset}" width="1" height="1"/>`
        : [],
    ),
  );
  const border = piece
    ? `<path d="M0 0H${w}V${h}H0Z M1 1V${h - 1}H${w - 1}V1Z" fill-rule="evenodd"/>`
    : "";
  const logo =
    showLogo && !piece && matrix.length === 57
      ? `<rect x="30" y="30" width="5" height="5" rx=".3" fill="white"/><text x="32.5" y="33.25" text-anchor="middle" font-family="sans-serif" font-size="2.5" font-weight="bold" fill="black">SM</text>`
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 16}" height="${h * 16}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><rect width="${w}" height="${h}" fill="white"/><g fill="black">${border}${cells.join("")}</g>${logo}</svg>`;
}

export function downloadSvg(svg, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function downloadPng(svg, name) {
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext("2d").drawImage(img, 0, 0);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = name;
  a.click();
}

// Sample the centre of each module after the photo has been perspective corrected.
export function samplePiece(imageData, columns, rows) {
  const w = columns + QUIET * 2 + 2;
  const h = rows + QUIET * 2 + 2;
  const values = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < columns; x++) {
      const px = Math.floor(((x + QUIET + 1.5) * imageData.width) / w);
      const py = Math.floor(((y + QUIET + 1.5) * imageData.height) / h);
      const i = (py * imageData.width + px) * 4;
      row.push(
        imageData.data[i] + imageData.data[i + 1] + imageData.data[i + 2] < 384
          ? 1
          : 0,
      );
    }
    values.push(row);
  }
  return values;
}

export function decodeJoined(a, b) {
  if (
    a.length !== 29 ||
    b.length !== 28 ||
    a.some((r) => r.length !== 57) ||
    b.some((r) => r.length !== 57)
  )
    throw new Error("Ukuran potongan QR tidak sesuai.");
  const matrix = [...a, ...b];
  const scale = 8,
    quiet = QUIET;
  const size = (57 + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  matrix.forEach((row, y) =>
    row.forEach((value, x) => {
      if (!value) return;
      for (let py = 0; py < scale; py++)
        for (let px = 0; px < scale; px++) {
          const i =
            (((y + quiet) * scale + py) * size + (x + quiet) * scale + px) * 4;
          pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
        }
    }),
  );
  return (
    jsQR(pixels, size, size, { inversionAttempts: "dontInvert" })?.data || null
  );
}

// Four taps identify the printed border corners. The homography maps a canonical
// module grid to the photographed quadrilateral, correcting rotation and perspective.
export function rectify(image, points, columns, rows) {
  const width = (columns + QUIET * 2 + 2) * 12;
  const height = (rows + QUIET * 2 + 2) * 12;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const source = document.createElement("canvas");
  source.width = image.width;
  source.height = image.height;
  source.getContext("2d").drawImage(image, 0, 0);
  const src = source
    .getContext("2d")
    .getImageData(0, 0, image.width, image.height);
  const dst = canvas.getContext("2d").createImageData(width, height);
  const [p0, p1, p2, p3] = points;
  const dx1 = p1.x - p2.x,
    dx2 = p3.x - p2.x,
    dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y,
    dy2 = p3.y - p2.y,
    dy3 = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = Math.abs(det) < 1e-8 ? 0 : (dx3 * dy2 - dx2 * dy3) / det;
  const h = Math.abs(det) < 1e-8 ? 0 : (dx1 * dy3 - dx3 * dy1) / det;
  const a = p1.x - p0.x + g * p1.x,
    b = p3.x - p0.x + h * p3.x;
  const d = p1.y - p0.y + g * p1.y,
    e = p3.y - p0.y + h * p3.y;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width,
        v = (y + 0.5) / height,
        den = g * u + h * v + 1;
      const sx = Math.max(
        0,
        Math.min(image.width - 1, Math.round((a * u + b * v + p0.x) / den)),
      );
      const sy = Math.max(
        0,
        Math.min(image.height - 1, Math.round((d * u + e * v + p0.y) / den)),
      );
      const si = (sy * image.width + sx) * 4,
        di = (y * width + x) * 4;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = 255;
    }
  return samplePiece(dst, columns, rows);
}
