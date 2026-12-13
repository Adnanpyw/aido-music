/* AİDO ikon üretici — tema renkli, nota işaretli PNG üretir.
   Kullanım: node tools/make-icons.cjs */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..');

function crc32(buf) {
  let c;
  const t = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = t[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

const hex = h => {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
};

function inside(x, y, fn) {
  let hit = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (fn(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) hit++;
  return hit / 16;
}

function roundedCard(x, y, size, r) {
  const cx = Math.min(Math.max(x, r), size - r);
  const cy = Math.min(Math.max(y, r), size - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function noteAt(x, y, size) {
  const u = v => v * size;
  const ellRot = (cx, cy, rx, ry) => {
    const a = 18 * Math.PI / 180, dx = x - cx, dy = y - cy;
    const xr = dx * Math.cos(a) - dy * Math.sin(a);
    const yr = dx * Math.sin(a) + dy * Math.cos(a);
    return (xr / rx) ** 2 + (yr / ry) ** 2 <= 1;
  };
  if (ellRot(u(0.342), u(0.715), u(0.108), u(0.078))) return true;
  if (ellRot(u(0.695), u(0.625), u(0.1), u(0.072))) return true;
  if (x >= u(0.37) && x <= u(0.417) && y >= u(0.27) && y <= u(0.72)) return true;
  if (x >= u(0.723) && x <= u(0.77) && y >= u(0.17) && y <= u(0.63)) return true;
  const fx = (x - u(0.37)) / (u(0.77) - u(0.37));
  if (fx >= 0 && fx <= 1) {
    const top = u(0.27) + fx * (u(0.17) - u(0.27));
    const bot = u(0.385) + fx * (u(0.285) - u(0.385));
    if (y >= top && y <= bot) return true;
  }
  return false;
}

function makePng(size, primary, deep, maskable) {
  const [r1, g1, b1] = hex(primary);
  const [r2, g2, b2] = hex(deep);
  const sc = maskable ? 0.7 : 1;
  const off = (size * (1 - sc)) / 2;
  const rowLen = size * 4 + 1;
  const raw = Buffer.alloc(size * rowLen);

  for (let y = 0; y < size; y++) {
    raw[y * rowLen] = 0;
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const card = maskable ? 1 : inside(px, py, (a, b) => roundedCard(a, b, size, size * 0.24));
      const nx = (px - off) / sc;
      const ny = (py - off) / sc;
      const n = inside(nx, ny, (a, b) => noteAt(a, b, size));
      const t = (px / size + py / size) / 2;
      let R = Math.round(r1 + (r2 - r1) * t);
      let G = Math.round(g1 + (g2 - g1) * t);
      let B = Math.round(b1 + (b2 - b1) * t);
      R = Math.round(R + (255 - R) * n);
      G = Math.round(G + (255 - G) * n);
      B = Math.round(B + (255 - B) * n);
      const o = y * rowLen + 1 + x * 4;
      raw[o] = R;
      raw[o + 1] = G;
      raw[o + 2] = B;
      raw[o + 3] = Math.round(255 * Math.max(card, n));
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* Tema başına gradyan (style.css'teki --accent / --accent-deep ile aynı).
   red    ─ kırmızı-beyaz (açık)  ── aynı kırmızı, koyu arka planlı varyantı da üretilir
   orange ─ turuncu-beyaz (açık)  ── aynı turuncu, koyu arka planlı varyantı da üretilir */
const GRADS = {
  red: ['#e11d2e', '#a10f1e'],
  orange: ['#f97316', '#c2410c'],
};
const SUFFIX = { red: '', orange: '-orange' };

for (const theme of Object.keys(GRADS)) {
  const [p, d] = GRADS[theme];
  for (const size of [192, 512]) {
    fs.writeFileSync(path.join(OUT, `icon-${size}${SUFFIX[theme]}-v2.png`), makePng(size, p, d, false));
    fs.writeFileSync(path.join(OUT, `icon-${size}${SUFFIX[theme]}-maskable-v2.png`), makePng(size, p, d, true));
  }
  console.log(theme, 'ikonları yazıldı');
}
fs.copyFileSync(path.join(OUT, 'icon-192-v2.png'), path.join(OUT, 'apple-touch-icon-v2.png'));
fs.copyFileSync(path.join(OUT, 'icon-192-maskable-v2.png'), path.join(OUT, 'apple-touch-icon-maskable-v2.png'));
console.log('apple-touch ikonlari kopyalandi');
