import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Minimal dependency-free PNG generator for crisp Emerald MarginSeed icons (16, 32, 48, 128)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = (x + 0.5 - cx) / r;
      const dy = (y + 0.5 - cy) / r;
      const boxDist = Math.max(Math.abs(dx), Math.abs(dy));
      const cornerDist = Math.hypot(Math.max(0, Math.abs(dx) - 0.55), Math.max(0, Math.abs(dy) - 0.55));
      const insideBadge = boxDist <= 1.0 && cornerDist <= 0.45;

      if (!insideBadge) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      // Smooth emerald-to-teal gradient background
      const t = (x + y) / (2 * size);
      let R = Math.round(16 + (13 - 16) * t);
      let G = Math.round(185 + (148 - 185) * t);
      let B = Math.round(129 + (136 - 129) * t);

      // Draw crisp dark slate "M" + upward leaf glyph inside
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      const inLeftStem = nx >= 0.24 && nx <= 0.34 && ny >= 0.28 && ny <= 0.74;
      const inRightStem = nx >= 0.66 && nx <= 0.76 && ny >= 0.28 && ny <= 0.74;
      const inLeftDiag = nx >= 0.28 && nx <= 0.52 && Math.abs((ny - 0.30) - (nx - 0.28) * 1.15) < 0.065 && ny <= 0.60;
      const inRightDiag = nx >= 0.48 && nx <= 0.72 && Math.abs((ny - 0.30) - (0.72 - nx) * 1.15) < 0.065 && ny <= 0.60;

      if (inLeftStem || inRightStem || inLeftDiag || inRightDiag) {
        R = 2;
        G = 6;
        B = 23;
      }

      raw[idx] = R;
      raw[idx + 1] = G;
      raw[idx + 2] = B;
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve('apps/extension/public/icon');
fs.mkdirSync(outDir, { recursive: true });
for (const size of [16, 32, 48, 128]) {
  fs.writeFileSync(path.join(outDir, `${size}.png`), createIconPng(size));
}
console.log('Generated MarginSeed PNG icons (16, 32, 48, 128).');
