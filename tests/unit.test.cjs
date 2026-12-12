/* AİDO saf fonksiyon testleri (node:test, bağımlılık yok).
   Çalıştır: npm test   ya da   node --test tests/ */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const srvSrc = fs.readFileSync(path.join(ROOT, 'server', 'server.js'), 'utf8');

/* Kaynaktan dengeli parantezle bir blok çıkarır. */
function block(src, startIdx) {
  let j = src.indexOf('{', startIdx), depth = 0, k = j;
  for (; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { k++; break; } }
  }
  return src.slice(startIdx, k);
}
function grabFn(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' bulunamadı');
  return block(src, i);
}
function grabArrow(src, name) {
  const i = src.indexOf('const ' + name + ' =');
  assert.ok(i >= 0, name + ' bulunamadı');
  const end = src.indexOf('\n};', i);
  assert.ok(end > i, name + ' bloğu kapanmadı');
  return src.slice(i, end + 3);
}

const fmtTimeSrc = grabFn(appSrc, 'fmtTime');
const escapeHtmlSrc = grabFn(appSrc, 'escapeHtml');
const fmtSizeSrc = grabFn(appSrc, 'fmtSize');
const fmtDurSrc = grabArrow(srvSrc, 'fmtDur');

const lib = new Function(`
  ${fmtTimeSrc}
  ${escapeHtmlSrc}
  ${fmtSizeSrc}
  ${fmtDurSrc}
  return { fmtTime, escapeHtml, fmtSize, fmtDur };
`)();

describe('fmtTime (app.js)', () => {
  test('saniyeyi dk:sn yapar', () => {
    assert.equal(lib.fmtTime(0), '0:00');
    assert.equal(lib.fmtTime(9), '0:09');
    assert.equal(lib.fmtTime(61), '1:01');
    assert.equal(lib.fmtTime(3599), '59:59');
    assert.equal(lib.fmtTime(3600), '60:00');
  });
  test('geçersiz/boş değer 0:00', () => {
    assert.equal(lib.fmtTime(undefined), '0:00');
    assert.equal(lib.fmtTime(null), '0:00');
    assert.equal(lib.fmtTime(NaN), '0:00');
  });
  test('ondalık saniyeyi kırpar', () => {
    assert.equal(lib.fmtTime(59.9), '0:59');
  });
});

describe('fmtDur (server.js)', () => {
  test('0 geçerli bir süredir', () => {
    assert.equal(lib.fmtDur(0), '0:00');
  });
  test('ondalık süreyi yuvarlar', () => {
    assert.equal(lib.fmtDur(59.6), '1:00');
    assert.equal(lib.fmtDur(125.4), '2:05');
  });
  test('boş değer boş string', () => {
    assert.equal(lib.fmtDur(undefined), '');
    assert.equal(lib.fmtDur(null), '');
  });
  test('app.js ile aynı biçim (0 hariç)', () => {
    for (const s of [1, 59, 60, 61, 599, 3600]) {
      assert.equal(lib.fmtDur(s), lib.fmtTime(s), 's=' + s);
    }
  });
});

describe('escapeHtml (app.js)', () => {
  test('tehlikeli karakterleri kaçırır', () => {
    assert.equal(lib.escapeHtml('<img src=x onerror=alert(1)>'),
      '&lt;img src=x onerror=alert(1)&gt;');
    assert.equal(lib.escapeHtml(`"'&`), '&quot;&#39;&amp;');
  });
  test('null/undefined boş string', () => {
    assert.equal(lib.escapeHtml(null), '');
    assert.equal(lib.escapeHtml(undefined), '');
  });
  test('normal metni bozmaz', () => {
    assert.equal(lib.escapeHtml('Sezen Aksu — Gülümse'), 'Sezen Aksu — Gülümse');
  });
});

describe('fmtSize (app.js)', () => {
  test('KB ve MB', () => {
    assert.equal(lib.fmtSize(1024), '1 KB');
    assert.equal(lib.fmtSize(1024 * 1024), '1 MB');
    assert.equal(lib.fmtSize(1024 * 1024 * 3), '3 MB');
  });
  test('0 / boş → -', () => {
    assert.equal(lib.fmtSize(0), '-');
    assert.equal(lib.fmtSize(undefined), '-');
  });
});

describe('ytNormInv / ytNormPiped normalizasyonu', () => {
  const ytNormInvSrc = grabFn(appSrc, 'ytNormInv');
  const ytNormPipedSrc = grabFn(appSrc, 'ytNormPiped');
  const { ytNormInv, ytNormPiped } = new Function(`
    ${fmtTimeSrc}
    ${ytNormInvSrc}
    ${ytNormPipedSrc}
    return { ytNormInv, ytNormPiped };
  `)();

  test('Invidious: videoId olmayanlar atılır', () => {
    const r = ytNormInv({ items: [
      { videoId: 'abc', title: 'A', author: 'X', lengthSeconds: 61 },
      { title: 'kanal' },
    ] });
    assert.equal(r.length, 1);
    assert.deepEqual(r[0], {
      id: 'abc', title: 'A', author: 'X', dur: '1:01',
      thumb: 'https://i.ytimg.com/vi/abc/mqdefault.jpg',
    });
  });

  test('Invidious: alan yoksa varsayılanlar', () => {
    const r = ytNormInv({ items: [{ videoId: 'z' }] });
    assert.equal(r[0].title, 'Bilinmeyen');
    assert.equal(r[0].author, 'YouTube');
    assert.equal(r[0].dur, '');
  });

  test('Piped: /watch?v= olmayanlar atılır', () => {
    const r = ytNormPiped({ items: [
      { url: '/watch?v=q1', title: 'T', uploaderName: 'U', duration: 125 },
      { url: '/channel/UC1', title: 'kanal' },
    ] });
    assert.equal(r.length, 1);
    assert.equal(r[0].id, 'q1');
    assert.equal(r[0].dur, '2:05');
  });

  test('boş yanıt çökmez', () => {
    assert.deepEqual(ytNormInv({}), []);
    assert.deepEqual(ytNormPiped({}), []);
  });
});

describe('resolveStream format seçimi (server.js)', () => {
  const resolveSrc = grabFn(srvSrc, 'resolveStream').replace('function resolveStream(', 'async function resolveStream(');
  const make = fakeJson => new Function('ytdlp', `
    ${resolveSrc}
    return resolveStream;
  `)(async () => fakeJson);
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
