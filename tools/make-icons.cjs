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

/* 4x4 alt örneklemeli kapsama (kenar yumuşatma) */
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

/* Nota: 512 tabanlı koordinat sistemi, ölçeklenir */
function noteAt(x, y, size) {
  const u = v => v * size;
  const ell = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  if (ell(u(0.415), u(0.665), u(0.082), u(0.070))) return true; // sol nota başı (hafif eğik)
  if (ell(u(0.635), u(0.585), u(0.068), u(0.058))) return true; // sağ nota başı
  if (x >= u(0.565) && x <= u(0.625) && y >= u(0.30) && y <= u(0.63)) return true; // gövde
  const fx = (x - u(0.565)) / (u(0.75) - u(0.565)); // bayrak
  if (fx >= 0 && fx <= 1) {
    const top = u(0.30) + fx * (u(0.35) - u(0.30));
    const bot = u(0.41) + fx * (u(0.46) - u(0.41));
    if (y >= top && y <= bot) return true;
  }
  if (x >= u(0.415) && x <= u(0.625) && y >= u(0.30) && y <= u(0.40)) return true; // iki notayı bağlayan çizgi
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

const RED = ['#e11d2e', '#a10f1e'];
const ORANGE = ['#f97316', '#c2410c'];

for (const [theme, [p, d]] of [['red', RED], ['orange', ORANGE]]) {
  for (const size of [192, 512]) {
    const plain = makePng(size, p, d, false);
    const mask = makePng(size, p, d, true);
    const safe = size * 0.8; // maskable güvenli alan: notayı biraz daha küçült
    void safe;
    const suffix = theme === 'red' ? '' : '-' + theme;
    fs.writeFileSync(path.join(OUT, `icon-${size}${suffix}.png`), plain);
    fs.writeFileSync(path.join(OUT, `icon-${size}${suffix}-maskable.png`), mask);
  }
  console.log(theme, 'ikonları yazıldı');
}
