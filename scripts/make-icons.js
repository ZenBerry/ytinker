const fs = require("fs");
const zlib = require("zlib");

const sizes = [16, 32, 48, 128];
const bg = [247, 247, 244, 255];
const white = [255, 255, 255, 255];
const ink = [17, 17, 17, 255];

function crc32(buffer) {
  let crc = -1;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}

function setPixel(pixels, size, x, y, color) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const offset = (y * size + x) * 4;
  pixels[offset] = color[0];
  pixels[offset + 1] = color[1];
  pixels[offset + 2] = color[2];
  pixels[offset + 3] = color[3];
}

function blendPixel(pixels, size, x, y, color, alpha) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const offset = (y * size + x) * 4;
  const a = Math.max(0, Math.min(1, alpha));
  for (let i = 0; i < 4; i += 1) {
    pixels[offset + i] = Math.round(pixels[offset + i] * (1 - a) + color[i] * a);
  }
}

function fillCircle(pixels, size, cx, cy, radius, color) {
  const min = Math.floor(cx - radius - 1);
  const max = Math.ceil(cx + radius + 1);
  for (let y = min; y <= max; y += 1) {
    for (let x = min; x <= max; x += 1) {
      const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const coverage = radius + 0.5 - distance;
      if (coverage > 0) blendPixel(pixels, size, x, y, color, coverage);
    }
  }
}

function strokeLine(pixels, size, ax, ay, bx, by, width, color) {
  const minX = Math.floor(Math.min(ax, bx) - width);
  const maxX = Math.ceil(Math.max(ax, bx) + width);
  const minY = Math.floor(Math.min(ay, by) - width);
  const maxY = Math.ceil(Math.max(ay, by) + width);
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
      const cx = ax + t * dx;
      const cy = ay + t * dy;
      const coverage = width / 2 + 0.5 - Math.hypot(px - cx, py - cy);
      if (coverage > 0) blendPixel(pixels, size, x, y, color, coverage);
    }
  }
}

function makeIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    pixels.set(bg, i * 4);
  }

  const cx = size / 2;
  const cy = size / 2;
  fillCircle(pixels, size, cx, cy, size * 0.38, ink);
  fillCircle(pixels, size, cx, cy, size * 0.3, white);

  const stroke = Math.max(1.2, size * 0.092);
  strokeLine(pixels, size, size * 0.36, size * 0.34, size * 0.5, size * 0.51, stroke, ink);
  strokeLine(pixels, size, size * 0.64, size * 0.34, size * 0.5, size * 0.51, stroke, ink);
  strokeLine(pixels, size, size * 0.5, size * 0.5, size * 0.5, size * 0.68, stroke, ink);

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    pixels.copy(raw, row + 1, y * size * 4, (y + 1) * size * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

fs.mkdirSync("icons", { recursive: true });
for (const size of sizes) {
  fs.writeFileSync(`icons/icon-${size}.png`, makeIcon(size));
}
