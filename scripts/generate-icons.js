import fs from 'fs';
import zlib from 'zlib';

function createPNG(width, height, drawFn) {
  // RGBA buffer
  const rowSize = width * 4;
  const rawData = Buffer.alloc((rowSize + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * (rowSize + 1);
    rawData[rowOffset] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;
      const [r, g, b, a] = drawFn(x, y, width, height);
      rawData[pixelOffset] = r;
      rawData[pixelOffset + 1] = g;
      rawData[pixelOffset + 2] = b;
      rawData[pixelOffset + 3] = a;
    }
  }

  const compressedData = zlib.deflateSync(rawData);

  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // Bit depth: 8
  ihdr[9] = 6; // Color type: 6 (RGBA)
  ihdr[10] = 0; // Compression: deflate
  ihdr[11] = 0; // Filter method
  ihdr[12] = 0; // Interlace: none

  function makeChunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);

    const crcBuf = Buffer.alloc(4);
    const crcVal = crc32(Buffer.concat([typeBuf, data]));
    crcBuf.writeUInt32BE(crcVal, 0);

    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  // CRC32 table
  function crc32(buf) {
    let crc = -1;
    for (let i = 0; i < buf.length; i++) {
      let byte = buf[i];
      for (let j = 0; j < 8; j++) {
        const bit = (crc ^ byte) & 1;
        crc = (crc >>> 1) ^ (bit ? 0xedb88320 : 0);
        byte >>>= 1;
      }
    }
    return (crc ^ -1) >>> 0;
  }

  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressedData);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Icon Drawer: Deep blue/slate background with emerald vault icon
function drawAppIcon(x, y, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);

  // Background gradient from #0f172a to #020617
  const t = y / h;
  let r = Math.round(15 * (1 - t) + 4 * t);
  let g = Math.round(23 * (1 - t) + 8 * t);
  let b = Math.round(42 * (1 - t) + 18 * t);
  let a = 255;

  const rOuter = w * 0.38;
  const rRingInner = w * 0.32;
  const rDoor = w * 0.26;
  const rHub = w * 0.12;

  // Outer glowing ring (#10b981)
  if (dist <= rOuter && dist >= rRingInner) {
    return [16, 185, 129, 255];
  }

  // Inner Vault Door (#1e293b)
  if (dist < rRingInner && dist >= rDoor) {
    return [30, 41, 59, 255];
  }

  if (dist < rDoor) {
    // Check spokes
    const isSpoke = (Math.abs(dx) < w * 0.02 && dist < rDoor * 0.9) ||
                    (Math.abs(dy) < w * 0.02 && dist < rDoor * 0.9) ||
                    (Math.abs(dx - dy) < w * 0.02 && dist < rDoor * 0.9) ||
                    (Math.abs(dx + dy) < w * 0.02 && dist < rDoor * 0.9);

    if (dist <= rHub) {
      // Golden / emerald center
      return [16, 185, 129, 255];
    }

    if (isSpoke) {
      return [52, 211, 153, 255];
    }

    return [15, 23, 42, 255];
  }

  // Subtle border highlight
  if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
    return [16, 185, 129, 100];
  }

  return [r, g, b, a];
}

if (!fs.existsSync('./public')) {
  fs.mkdirSync('./public', { recursive: true });
}

fs.writeFileSync('./public/pwa-192x192.png', createPNG(192, 192, drawAppIcon));
fs.writeFileSync('./public/pwa-512x512.png', createPNG(512, 512, drawAppIcon));
fs.writeFileSync('./public/pwa-maskable-512x512.png', createPNG(512, 512, drawAppIcon));
fs.writeFileSync('./public/apple-touch-icon.png', createPNG(180, 180, drawAppIcon));

console.log('Icons created successfully in ./public');
