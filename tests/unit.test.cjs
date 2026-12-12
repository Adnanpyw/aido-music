/* AİDO saf fonksiyon testleri (node:test, bağımlılık yok).
   Çalıştır: node --test tests/*.test.cjs */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, "..");
const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const srvSrc = fs.readFileSync(path.join(ROOT, 'server', 'server.js'), 'utf8');

/* Kaynaktan dengeli parantezle bir blok çıkarır. */
function block(src, startIdx) {
  let j = src.indexOf('{', startIdx),
    depth = 0,
    k = j;
  for (; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') {
      depth--;
      if (depth === 0) {
        k++;
        break;
      }
    }
  }
  return src.slice(startIdx, k);
}
function grabFn(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' bulunamadı');
  return block(src, i);
}
/* `const name = ...;` — noktalı virgülle biten tek satırlık ok fonksiyonu */
function grabConst(src, name) {
  const i = src.indexOf('const ' + name + ' =');
  assert.ok(i >= 0, name + ' bulunamadı');
  const end = src.indexOf(';\n', i);
  assert.ok(end > i, name + ' kapanmadı');
  return src.slice(i, end + 1);
}

const fmtTimeSrc = grabFn(appSrc, 'fmtTime');
const escapeHtmlSrc = grabFn(appSrc, 'escapeHtml');
const fmtSizeSrc = grabFn(appSrc, 'fmtSize');
/* Satır sonları CRLF olabilir: bloğu '\n}' yerine kapatan '}' ile bul, sonuna ; ekle. */
const fmtDurSrc = srvSrc.slice(srvSrc.indexOf('const fmtDur ='), srvSrc.indexOf('}', srvSrc.indexOf('const fmtDur =')) + 1) + ';';

const lib = new Function(`
  ${fmtTimeSrc}
  ${escapeHtmlSrc}
  ${fmtSizeSrc}
  return { fmtTime, escapeHtml, fmtSize };
`)();

describe('app.js — fmtTime', () => {
  test('m:ss', () => {
    assert.equal(lib.fmtTime(0), '0:00');
    assert.equal(lib.fmtTime(9), '0:09');
    assert.equal(lib.fmtTime(61), '1:01');
    assert.equal(lib.fmtTime(599), '9:59');
  });
  test('saat ekler', () => {
    assert.equal(lib.fmtTime(3600), '1:00:00');
    assert.equal(lib.fmtTime(3672), '1:01:12');
  });
  test('bozuk girdi → 0:00', () => {
    assert.equal(lib.fmtTime(NaN), '0:00');
    assert.equal(lib.fmtTime(-3), '0:00');
    assert.equal(lib.fmtTime(undefined), '0:00');
  });
});

describe('app.js — escapeHtml', () => {
  test('XSS kaçırma', () => {
    assert.equal(lib.escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
    assert.equal(lib.escapeHtml('a & b'), 'a &amp; b');
    assert.equal(lib.escapeHtml('"x"'), '&quot;x&quot;');
    assert.equal(lib.escapeHtml("'y'"), '&#39;y&#39;');
  });
  test('null/undefined → boş', () => {
    assert.equal(lib.escapeHtml(null), '');
    assert.equal(lib.escapeHtml(undefined), '');
  });
});

describe('app.js — fmtSize', () => {
  test('KB ve MB', () => {
    assert.equal(lib.fmtSize(2048), '2 KB');
    assert.equal(lib.fmtSize(1024 * 1024), '1.0 MB');
    assert.equal(lib.fmtSize(1024 * 1024 * 12), '12 MB');
  });
  test('0 / boş → —', () => {
    assert.equal(lib.fmtSize(0), '—');
    assert.equal(lib.fmtSize(undefined), '—');
  });
});

describe('server.js — fmtDur', () => {
  const fmtDur = new Function(fmtDurSrc + '; return fmtDur;')();
  test('saniye → m:ss', () => {
    assert.equal(fmtDur(61), '1:01');
    assert.equal(fmtDur(600), '10:00');
  });
  test('0 → 0:00, boş → boş dize', () => {
    assert.equal(fmtDur(0), '0:00');
    assert.equal(fmtDur(undefined), '');
    assert.equal(fmtDur(null), '');
  });
});

describe('app.js — arama normalizasyonu', () => {
  /* Kaynak, `const X = ...;` bildiriminden bloğun kapandığı satıra kadar alınır.
     CRLF (Windows) ve LF (Linux) ikisinde de çalışsın diye `\n\n` hiçbir yere
     kullanılmaz: noktalı virgülle biten son satır aranır. */
  const srcOf = name => {
    const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
    const i = app.indexOf("const " + name + " =");
    assert.ok(i >= 0, name + " bulunamadı");
    let at = i;
    let son = -1;
    while (at !== -1) {
      const eol = app.indexOf("\n", at);
      if (eol === -1) {
        son = app.length;
        break;
      }
      const satir = app.slice(at, eol).trimEnd();
      at = eol + 1;
      if (/\}\)\)?;$/.test(satir) || /^\s*[\w.]+\s*;$/.test(satir)) {
        son = eol;
        break;
      }
    }
    assert.ok(son > i, name + " bloğu kapanmadı");
    return app.slice(i, son).trim();
  };
  const normInvSrc = srcOf("normInv");
  const normPipedSrc = srcOf("normPiped");
  const { normInv, normPiped } = new Function(`
    ${fmtTimeSrc}
    ${normInvSrc}
    ${normPipedSrc}
    return { normInv, normPiped };
  `)();

  test('Invidious: videoId olmayanlar atılır', () => {
    const r = normInv({
      items: [
        { videoId: 'abc', title: 'A', author: 'X', lengthSeconds: 61 },
        { title: 'kanal' },
      ],
    });
    assert.equal(r.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(r[0])), {
      id: 'abc',
      title: 'A',
      author: 'X',
      dur: '1:01',
      thumb: 'https://i.ytimg.com/vi/abc/mqdefault.jpg',
    });
  });

  test('Invidious: alan yoksa varsayılan', () => {
    const r = normInv({ items: [{ videoId: 'z' }] });
    assert.equal(r[0].title, 'Bilinmeyen');
    assert.equal(r[0].author, 'YouTube');
    assert.equal(r[0].dur, '');
  });

  test('Piped: /watch?v= olmayanlar atılır', () => {
    const r = normPiped({
      items: [
        { url: '/watch?v=q1', title: 'T', uploaderName: 'U', duration: 125 },
        { url: '/channel/UC1', title: 'kanal' },
      ],
    });
    assert.equal(r.length, 1);
    assert.equal(r[0].id, 'q1');
    assert.equal(r[0].dur, '2:05');
  });

  test('boş yanıt çökmez', () => {
    assert.deepEqual(normInv({}), []);
    assert.deepEqual(normPiped({}), []);
  });
});

describe('server.js — resolveStream format seçimi', () => {
  const resolveSrc = grabFn(srvSrc, 'resolveStream').replace('function resolveStream(', 'async function resolveStream(');
  const make = fakeJson =>
    new Function(
      'ytdlp',
      `
    ${resolveSrc}
    return resolveStream;
  `,
    )(async () => fakeJson);
  const formats = [
    { url: 'u139', vcodec: 'none', acodec: 'mp4a', ext: 'm4a', abr: 48 },
    { url: 'u140', vcodec: 'none', acodec: 'mp4a', ext: 'm4a', abr: 128 },
    { url: 'u251', vcodec: 'none', acodec: 'opus', ext: 'webm', abr: 160 },
    { url: 'p18', vcodec: 'avc1', acodec: 'mp4a', ext: 'mp4', height: 360 },
    { url: 'p22', vcodec: 'avc1', acodec: 'mp4a', ext: 'mp4', height: 720 },
    { url: 'p22b', vcodec: 'avc1', acodec: 'mp4a', ext: 'mp4', height: 720 },
    { url: 'v137', vcodec: 'avc1', acodec: 'none', ext: 'mp4', height: 1080 },
    { url: 'v136', vcodec: 'avc1', acodec: 'none', ext: 'mp4', height: 720 },
  ];

  test('m4a ses tercih edilir (en yüksek abr)', async () => {
    const r = await make({ title: 'T', formats })();
    assert.equal(r.audio.url, 'u140');
    assert.equal(r.audio.ext, 'm4a');
  });

  test('m4a yoksa en yüksek abr ses', async () => {
    const onlyOpus = formats.filter(f => f.ext !== 'm4a');
    const r = await make({ formats: onlyOpus })();
    assert.equal(r.audio.url, 'u251');
  });

  test('progressive mp4 seçilir', async () => {
    const r = await make({ formats })();
    assert.ok(r.mp4.url.startsWith('p'), 'progressive olmalı: ' + r.mp4.url);
  });

  test('video-only seçilir', async () => {
    const r = await make({ formats })();
    assert.ok(r.videoOnly.url.startsWith('v'), 'videoOnly olmalı: ' + r.videoOnly.url);
  });

  test('ses yoksa audio null', async () => {
    const r = await make({ formats: formats.filter(f => f.vcodec !== 'none') })();
    assert.equal(r.audio, null);
  });

  test('başlık korunur, url olmayan formatlar atılır', async () => {
    const r = await make({ title: 'Şarkı', formats: [{ ext: 'm4a', vcodec: 'none', acodec: 'mp4a' }, ...formats] })();
    assert.equal(r.title, 'Şarkı');
    assert.ok(r.audio.url);
  });
});
