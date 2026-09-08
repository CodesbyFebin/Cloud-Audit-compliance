// Generates public/favicon.ico (32x32 PNG) and public/og-cover.png (1200x630 PNG).
// Zero external dependencies — uses only Node built-ins.
// Run: node scripts/make-assets.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import zlib from 'node:zlib';

const PUBLIC = new URL('../public/', import.meta.url);

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePng(w, h, rgb) {
  const [r, g, b] = rgb;
  const stride = w * 3 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0; // filter byte
    for (let x = 0; x < w; x++) {
      const o = y * stride + 1 + x * 3;
      // radial gradient + centered shield-ish mark
      const cx = w / 2, cy = h / 2;
      const d = Math.hypot(x - cx, y - cy);
      const maxD = Math.hypot(cx, cy);
      const t = d / maxD;
      const rr = Math.floor(15 + (59 - 15) * t);
      const gg = Math.floor(24 + (130 - 24) * t);
      const bb = Math.floor(32 + (246 - 32) * t);
      raw[o] = rr; raw[o + 1] = gg; raw[o + 2] = bb;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(PUBLIC, { recursive: true });
const faviconPng = makePng(32, 32, [59, 130, 246]);
const applePng = makePng(180, 180, [59, 130, 246]);
const ogPng = makePng(1200, 630, [59, 130, 246]);

// ICO container (single 32x32 PNG entry)
const icondir = Buffer.alloc(6);
icondir.writeUInt16LE(0, 0); // reserved
icondir.writeUInt16LE(1, 2); // type = icon
icondir.writeUInt16LE(1, 4); // count
const entry = Buffer.alloc(16);
entry[0] = 32; entry[1] = 32; // width/height (0 means 256)
entry[2] = 0; // color count
entry[3] = 0; // reserved
entry.writeUInt16LE(1, 4); // planes
entry.writeUInt16LE(32, 6); // bit count
entry.writeUInt32LE(faviconPng.length, 8); // bytes
entry.writeUInt32LE(6 + 16, 12); // offset
const ico = Buffer.concat([icondir, entry, faviconPng]);

writeFileSync(new URL('favicon.png', PUBLIC), faviconPng);
writeFileSync(new URL('apple-touch-icon.png', PUBLIC), applePng);
writeFileSync(new URL('og-cover.png', PUBLIC), ogPng);
writeFileSync(new URL('favicon.ico', PUBLIC), ico);
console.log('wrote public/favicon.png, apple-touch-icon.png, og-cover.png, favicon.ico');