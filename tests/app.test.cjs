/* AİDO testleri — saf fonksiyonlar + sunucu uçları (node:test, bağımlılık yok).
   Çalıştır: node --test tests/*.test.cjs */
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const vm = require('node:vm');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ---- kaynaktan fonksiyon çıkarma ---- */
function block(src, startIdx) {
  let depth = 0;
  let i = src.indexOf('{', startIdx);
  const from = i;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(from, i + 1);
    }
  }
  throw new Error('blok bulunamadı');
}
function grabFn(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' bulunamadı');
  return src.slice(i, src.indexOf('{', i)) + block(src, i);
}

/* ---- tarayıcı taklidi (app.js/auth.js/library.js) ---- */
function makeWindow(extra = {}) {
  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    clear: () => store.clear(),
    get length() {
      return store.size;
    },
  };
  const win = {
    localStorage,
    document: {
      readyState: 'complete',
      documentElement: { setAttribute() {}, getAttribute: () => 'red', lang: 'tr', dir: 'ltr' },
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      getElementById: () => null,
      createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {} }),
      head: { appendChild() {} },
      body: { appendChild() {} },
    },
    location: { origin: 'http://127.0.0.1:8787', search: '', hash: '', pathname: '/' },
    crypto: require('node:crypto').webcrypto,
    navigator: { language: 'tr', userAgent: 'node' },
    URLSearchParams,
    TextEncoder,
    Image: class {},
    AbortController,
    setTimeout,
    clearTimeout,
    indexedDB: undefined,
    ...extra,
  };
  win.window = win;
  return win;
}

describe('app.js — biçimlendirme', () => {
  const src = read('app.js');
  const ctx = new Function(
    'window',
    src.slice(src.indexOf('function fmtTime'), src.indexOf('function escapeHtml') > 0 ? src.indexOf('function escapeHtml') : src.length) +
      '; return { fmtTime, fmtSize };',
  )(makeWindow());
  const { fmtTime, fmtSize } = ctx;

  test('fmtTime saniyeyi m:ss yapar', () => {
    assert.equal(fmtTime(0), '0:00');
    assert.equal(fmtTime(5), '0:05');
    assert.equal(fmtTime(61), '1:01');
    assert.equal(fmtTime(125.4), '2:05');
  });

  test('fmtTime saat ekler', () => {
    assert.equal(fmtTime(3600), '1:00:00');
    assert.equal(fmtTime(3725), '1:02:05');
  });

  test('fmtTime bozuk girdide 0:00', () => {
    assert.equal(fmtTime(undefined), '0:00');
    assert.equal(fmtTime(NaN), '0:00');
    assert.equal(fmtTime(-4), '0:00');
  });

  test('fmtSize MB/KB', () => {
    assert.equal(fmtSize(0), '—');
    assert.equal(fmtSize(2048), '2 KB');
    assert.equal(fmtSize(5 * 1024 * 1024), '5.0 MB');
  });
});

describe('app.js — escapeHtml', () => {
  const src = read('app.js');
  const i = src.indexOf('function escapeHtml');
  const j = src.indexOf('let toastTimer');
  const { escapeHtml } = new Function(src.slice(i, j) + '; return { escapeHtml };')();

  test('tehlikeli karakterleri kaçırır', () => {
    assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
    assert.equal(escapeHtml('a & b'), 'a &amp; b');
    assert.equal(escapeHtml('"tırnak"'), '&quot;tırnak&quot;');
    assert.equal(escapeHtml(null), '');
  });
});

describe('auth.js — hesap akışı', () => {
  function boot() {
    const win = makeWindow();
    const ctx = vm.createContext(win);
    vm.runInContext(read('auth.js'), ctx, { filename: 'auth.js' });
    return win.AidoAuth;
  }

  test('kısa kullanıcı adı reddedilir', async () => {
    await assert.rejects(() => boot().signup({ username: 'ab', password: 'parola123' }), /auth\.err\.user/);
  });

  test('geçersiz karakterli kullanıcı adı reddedilir', async () => {
    await assert.rejects(() => boot().signup({ username: 'ad nan!', password: 'parola123' }), /auth\.err\.user/);
  });

  test('kısa parola reddedilir', async () => {
    await assert.rejects(() => boot().signup({ username: 'adnan', password: 'kisa' }), /auth\.err\.pw/);
  });

  test('kayıt → oturum → çıkış', async () => {
    const A = boot();
    const u = await A.signup({ username: 'Adnan', password: 'parola123' });
    assert.equal(u.u, 'Adnan');
    assert.equal(u.hash, undefined, 'hash sızmamalı');
    assert.equal(u.salt, undefined, 'salt sızmamalı');
    assert.equal(A.current().u, 'Adnan');
    A.logout();
    assert.equal(A.current(), null);
  });

  test('giriş büyük/küçük harf duyarsız', async () => {
    const A = boot();
    await A.signup({ username: 'Adnan', password: 'parola123' });
    A.logout();
    const u = await A.login('ADNAN', 'parola123');
    assert.equal(u.u, 'Adnan');
  });

  test('yanlış parola reddedilir', async () => {
    const A = boot();
    await A.signup({ username: 'adnan', password: 'parola123' });
    await assert.rejects(() => A.login('adnan', 'yanlis123'), /auth\.err\.credentials/);
  });

  test('aynı kullanıcı adı iki kez alınamaz', async () => {
    const A = boot();
    await A.signup({ username: 'adnan', password: 'parola123' });
    await assert.rejects(() => A.signup({ username: 'ADNAN', password: 'baska12345' }), /auth\.err\.taken/);
  });

  test('parola düz metin saklanmıyor; PBKDF2 210k tur', async () => {
    const win = makeWindow();
    vm.runInContext(read('auth.js'), vm.createContext(win), { filename: 'auth.js' });
    await win.AidoAuth.signup({ username: 'adnan', password: 'parola123' });
    const raw = win.localStorage.getItem('aido.users.v1');
    assert.ok(!raw.includes('parola123'), 'düz parola localStorage\'da!');
    const rec = JSON.parse(raw).adnan;
    assert.equal(rec.algo, 'pbkdf2-sha256');
    assert.equal(rec.iter, 210000);
    assert.equal(rec.hash.length, 64);
    assert.ok(rec.salt.length >= 32);
  });

  test('kitaplık anahtarı kullanıcıya özel', async () => {
    const A = boot();
    assert.equal(A.libraryKey(), 'aido.library.guest');
    await A.signup({ username: 'adnan', password: 'parola123' });
    assert.equal(A.libraryKey(), 'aido.library.adnan');
  });

  test('misafir indirmeleri hesaba taşınır', async () => {
    const win = makeWindow();
    vm.runInContext(read('auth.js'), vm.createContext(win), { filename: 'auth.js' });
    const A = win.AidoAuth;
    win.localStorage.setItem('aido.library.guest', JSON.stringify([{ key: 'k1', title: 'A' }, { key: 'k2', title: 'B' }]));
    await A.signup({ username: 'adnan', password: 'parola123' });
    const moved = A.adoptGuestLibrary();
    assert.equal(moved, 2);
    assert.equal(JSON.parse(win.localStorage.getItem('aido.library.adnan')).length, 2);
    assert.equal(JSON.parse(win.localStorage.getItem('aido.library.guest')).length, 0);
  });
});

describe('library.js — meta ve sıralama', () => {
  function boot() {
    const win = makeWindow();
    const ctx = vm.createContext(win);
    vm.runInContext(read('auth.js'), ctx, { filename: 'auth.js' });
    vm.runInContext(read('library.js'), ctx, { filename: 'library.js' });
    return win;
  }

  test('move sırayı değiştirir', () => {
    const win = boot();
    const L = win.AidoLibrary;
    L.saveList([{ key: 'a' }, { key: 'b' }, { key: 'c' }]);
    L.move('c', 'a');
    /* vm bağlamında üretilen diziler farklı prototipte: JSON ile normalleştir */
    assert.deepEqual(JSON.parse(JSON.stringify(L.list().map(x => x.key))), ['c', 'a', 'b']);
  });

  test('moveTo indekse taşır', () => {
    const win = boot();
    const L = win.AidoLibrary;
    L.saveList([{ key: 'a' }, { key: 'b' }, { key: 'c' }]);
    L.moveTo('a', 2);
    assert.deepEqual(JSON.parse(JSON.stringify(L.list().map(x => x.key))), ['b', 'c', 'a']);
  });

  test('search başlık ve alt başlıkta arar (Türkçe harf duyarsız)', () => {
    const win = boot();
    const L = win.AidoLibrary;
    L.saveList([
      { key: 'a', title: 'Şımarık', sub: 'Tarkan' },
      { key: 'b', title: 'Dudu', sub: 'TARKAN' },
      { key: 'c', title: 'Başka', sub: 'x' },
    ]);
    assert.equal(L.search('tarkan').length, 2);
    assert.equal(L.search('şımarık').length, 1);
    assert.equal(L.search('').length, 3);
  });

  test('hashBlob aynı içerik için aynı anahtar', async () => {
    const win = boot();
    const a = await win.AidoLibrary.hashBlob(new Blob(['ayni icerik']));
    const b = await win.AidoLibrary.hashBlob(new Blob(['ayni icerik']));
    const c = await win.AidoLibrary.hashBlob(new Blob(['farkli']));
    assert.equal(a, b);
    assert.notEqual(a, c);
  });
});

/* ---------------- sunucu ---------------- */
/* Port: dosyaya özel taban + rastgele ofset (paralel koşuda çakışmasın) */
const PORT = Number(process.env.AIDO_TEST_PORT || 8850 + Math.floor(Math.random() * 40));
const BASE = 'http://127.0.0.1:' + PORT;
const FAKE = path.join(__dirname, 'fake');
const SITE = 'https://adnanpyw.github.io';

function req(method, p, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request(BASE + p, { method, headers }, res => {
      let body = '';
      res.on('data', c => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    r.on('error', reject);
    r.end();
  });
}

function rawGet(p) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(PORT, '127.0.0.1', () => {
      sock.write('GET ' + p + ' HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n');
    });
    let data = '';
    sock.setEncoding('utf8');
    sock.on('data', c => (data += c));
    sock.on('end', () => resolve(data));
    sock.on('error', reject);
  });
}

let srv;

before(async () => {
  srv = spawn(process.execPath, [path.join(ROOT, 'server', 'server.js')], {
    env: {
      ...process.env,
      AIDO_PORT: String(PORT),
      PYTHONPATH: FAKE + (process.env.PYTHONPATH ? path.delimiter + process.env.PYTHONPATH : ''),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let ok = false;
  srv.stdout.on('data', d => {
    if (String(d).includes('sunucu hazır')) ok = true;
  });
  srv.stderr.on('data', d => process.stderr.write('[srv] ' + d));
  for (let i = 0; i < 60 && !ok; i++) await new Promise(r => setTimeout(r, 200));
  assert.ok(ok, 'sunucu başlamadı');
});

after(() => {
  if (srv) srv.kill();
});

describe('sunucu — CORS', () => {
  test('izinsiz origin: yanıt var, ACAO yok', async () => {
    const r = await req('GET', '/health', { Origin: 'https://kotu.example' });
    assert.equal(r.status, 200);
    assert.equal(r.headers['access-control-allow-origin'], undefined);
  });

  test('izinsiz origin preflight → 403', async () => {
    const r = await req('OPTIONS', '/download?id=abcdefghijk', { Origin: 'https://kotu.example' });
    assert.equal(r.status, 403);
  });

  test('izinli origin: ACAO o origin, * değil', async () => {
    const r = await req('GET', '/health', { Origin: SITE });
    assert.equal(r.headers['access-control-allow-origin'], SITE);
    assert.equal(r.headers.vary, 'Origin');
  });

  test('izinli preflight: 204 + daraltılmış başlıklar', async () => {
    const r = await req('OPTIONS', '/search?q=x', {
      Origin: SITE,
      'Access-Control-Request-Private-Network': 'true',
    });
    assert.equal(r.status, 204);
    assert.equal(r.headers['access-control-allow-private-network'], 'true');
    assert.equal(r.headers['access-control-allow-headers'], 'Content-Type');
  });

  test('yerel origin izinli', async () => {
    const r = await req('GET', '/health', { Origin: 'http://127.0.0.1:' + PORT });
    assert.equal(r.headers['access-control-allow-origin'], 'http://127.0.0.1:' + PORT);
  });
});

describe('sunucu — uçlar', () => {
  test('/health yt-dlp durumunu bildirir', async () => {
    const j = JSON.parse((await req('GET', '/health')).body);
    assert.equal(j.ok, true);
    assert.equal(j.ytdlp, true);
  });

  test('/search q olmadan 400', async () => {
    assert.equal((await req('GET', '/search')).status, 400);
  });

  test('/search sahte yt-dlp sonucunu normalize eder', async () => {
    const r = await req('GET', '/search?q=tarkan');
    assert.equal(r.status, 200);
    const j = JSON.parse(r.body);
    assert.equal(j.items.length, 2);
    assert.deepEqual(j.items[0], {
      id: 'vid00000001',
      title: 'Sahte Şarkı 1',
      author: 'Sahte Kanal',
      dur: '1:01',
      thumb: 'https://i.ytimg.com/vi/vid00000001/mqdefault.jpg',
    });
  });

  test('/stream geçersiz id → 400', async () => {
    assert.equal((await req('GET', '/stream?id=kotu!')).status, 400);
    assert.equal((await req('GET', '/stream?id=abc')).status, 400);
  });

  test('/stream m4a ses ve progressive mp4 döndürür', async () => {
    const j = JSON.parse((await req('GET', '/stream?id=vid00000001')).body);
    assert.equal(j.audio.url, 'https://cdn.example/audio140.m4a');
    assert.equal(j.audio.ext, 'm4a');
    assert.ok(j.mp4 && j.mp4.url.startsWith('https://cdn.example/prog'));
    assert.ok(j.videoOnly && j.videoOnly.url.startsWith('https://cdn.example/vid'));
  });

  test('/download geçersiz id → 400', async () => {
    assert.equal((await req('GET', '/download?id=x')).status, 400);
  });
});

describe('sunucu — statik dosyalar', () => {
  test('/ index.html döner', async () => {
    const r = await req('GET', '/');
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /text\/html/);
    assert.match(r.body, /AİDO/);
  });

  test('css/js doğru MIME', async () => {
    assert.match((await req('GET', '/style.css')).headers['content-type'], /text\/css/);
    assert.match((await req('GET', '/app.js')).headers['content-type'], /javascript/);
  });

  test('olmayan dosya 404', async () => {
    assert.equal((await req('GET', '/yok-boyle-bir-dosya.js')).status, 404);
  });

  test('server/ klasörü dışarıya verilmez', async () => {
    assert.equal((await req('GET', '/server/server.js')).status, 404);
  });

  test('path traversal reddedilir', async () => {
    for (const p of ['/../package.json', '/..%2f..%2fetc%2fpasswd', '/%2e%2e/%2e%2e/windows/win.ini']) {
      const raw = await rawGet(p);
      const status = Number(raw.split(' ')[1]);
      assert.ok(status === 404 || status === 400, p + ' → ' + status);
      assert.ok(!/"name"\s*:/.test(raw), 'depo kökünde dosya sızdı: ' + p);
    }
  });
});

/* ---------------- site tutarlılığı ---------------- */
describe('site — kabuk dosyaları', () => {
  const html = read('index.html');
  const sw = read('sw.js');

  test('index.html id\'leri tekil', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    assert.deepEqual([...new Set(dup)], []);
  });

  /* AİDO 3.0: betikler js/ altında modüllere bölündü; sıra index.html'de tanımlı. */
  const SCRIPTS = ['icon.js', 'auth.js', 'library.js',
    'js/core.js', 'js/lists.js', 'js/audio-fx.js', 'js/player.js', 'js/views.js', 'js/assistant.js', 'js/app.js'];

  test('index.html her script dosyasını yüklüyor', () => {
    for (const f of SCRIPTS) {
      assert.ok(html.includes('src="' + f + '"'), f + ' eksik');
    }
  });

  test('script sırası bağımlılıklara uygun', () => {
    const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
    assert.deepEqual(order, SCRIPTS, 'index.html betik sırası beklenenden farklı');
  });

  test('tüm js modülleri depoda var', () => {
    const missing = SCRIPTS.filter(f => !fs.existsSync(path.join(ROOT, f)));
    assert.deepEqual(missing, []);
  });

  test('her modülün aradığı id HTML\'de var (dinamik olanlar hariç)', () => {
    /* hesap/menü sayfalarının içeriği çalışma anında üretiliyor: bu id'ler HTML'de olmaz */
    const DYNAMIC = ['accUser', 'accPass', 'accName', 'accSubmit', 'accSwitch',
      'accForm', 'accLogout', 'authForm', 'authErr', 'accSignup', 'menuStorage',
      'eqOn', 'eqPresets', 'eqBands', 'eqBass', 'eqBassVal', 'eqHint',
      'btnOpenAccount', 'installNow'];
    const present = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    const missing = [];
    for (const f of SCRIPTS) {
      const wanted = [...read(f).matchAll(/\$\('([a-zA-Z0-9_-]+)'\)/g)].map(m => m[1]);
      for (const id of new Set(wanted)) {
        if (DYNAMIC.includes(id)) continue;
        if (!present.has(id)) missing.push(f + ':' + id);
      }
    }
    assert.deepEqual(missing, [], 'eksik id: ' + missing.join(', '));
  });

  test('iki tema tanımlı', () => {
    const css = read('style.css');
    assert.match(css, /html\[data-theme="red"\]/);
    assert.match(css, /html\[data-theme="orange"\]/);
  });

  test('service worker kabuğu depoda var', () => {
    const shell = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]).filter(Boolean);
    const missing = shell.filter(p => !fs.existsSync(path.join(ROOT, p)));
    assert.deepEqual(missing, []);
  });

  test('manifest ikonları depoda var', () => {
    const man = JSON.parse(read('manifest.webmanifest'));
    const missing = man.icons.map(i => i.src).filter(p => !fs.existsSync(path.join(ROOT, p)));
    assert.deepEqual(missing, []);
    assert.equal(man.display, 'standalone');
  });
});
