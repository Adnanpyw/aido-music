/* AİDO sunucu entegrasyon testleri (node:test, bağımlılık yok).
   Sahte yt-dlp: tests/fake/yt_dlp paketi (PYTHONPATH ile devreye girer).
   Çalıştır: node --test tests/*.test.cjs */
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
/* Port: dosyaya özel taban + 0-40 arası rastgele ofset.
   Aynı anda koşan iki test dosyası ya da dolu port yüzünden EADDRINUSE olmasın. */
const PORT = Number(process.env.AIDO_TEST_PORT || 8792 + Math.floor(Math.random() * 40));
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

let srv;

/* Ham HTTP isteği: Node'un istemcisi `..` segmentlerini normalize ettiği için soket kullanıyoruz. */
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
  srv.stdout.on('data', d => { if (String(d).includes('sunucu hazır')) ok = true; });
  srv.stderr.on('data', d => process.stderr.write('[srv] ' + d));
  for (let i = 0; i < 60 && !ok; i++) await new Promise(r => setTimeout(r, 200));
  assert.ok(ok, 'sunucu başlamadı');
});

after(() => { if (srv) srv.kill(); });

describe('CORS', () => {
  test('izinsiz origin: yanıt var, ACAO yok', async () => {
    const r = await req('GET', '/health', { Origin: 'https://kotu.example' });
    assert.equal(r.status, 200);
    assert.equal(r.headers['access-control-allow-origin'], undefined);
  });

  test('izinsiz origin preflight → 403', async () => {
    const r = await req('OPTIONS', '/download?id=abcdefghijk', { Origin: 'https://kotu.example' });
    assert.equal(r.status, 403);
    assert.equal(r.headers['access-control-allow-private-network'], undefined);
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
    assert.equal(r.headers['access-control-allow-origin'], SITE);
  });

  test('yerel origin izinli', async () => {
    const r = await req('GET', '/health', { Origin: 'http://127.0.0.1:' + PORT });
    assert.equal(r.headers['access-control-allow-origin'], 'http://127.0.0.1:' + PORT);
  });

  test('Origin yoksa istek çalışır', async () => {
    const r = await req('GET', '/health');
    assert.equal(r.status, 200);
    assert.match(r.body, /"aido-server"/);
  });
});

describe('uçlar', () => {
  test('/health yt-dlp durumunu bildirir', async () => {
    const r = await req('GET', '/health');
    const j = JSON.parse(r.body);
    assert.equal(j.ok, true);
    assert.equal(j.ytdlp, true);
  });

  test('/search q olmadan 400', async () => {
    const r = await req('GET', '/search');
    assert.equal(r.status, 400);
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
    const r = await req('GET', '/stream?id=vid00000001');
    assert.equal(r.status, 200);
    const j = JSON.parse(r.body);
    assert.equal(j.audio.url, 'https://cdn.example/audio140.m4a');
    assert.equal(j.audio.ext, 'm4a');
    assert.ok(j.mp4 && j.mp4.url.startsWith('https://cdn.example/prog'));
    assert.ok(j.videoOnly && j.videoOnly.url.startsWith('https://cdn.example/vid'));
  });

  test('/download geçersiz id → 400', async () => {
    assert.equal((await req('GET', '/download?id=x')).status, 400);
  });
});

describe('statik dosyalar', () => {
  test('/ index.html döner', async () => {
    const r = await req('GET', '/');
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /text\/html/);
    assert.match(r.body, /AİDO/);
  });

  test('css/js doğru MIME', async () => {
    const css = await req('GET', '/style.css');
    assert.match(css.headers['content-type'], /text\/css/);
    const js = await req('GET', '/app.js');
    assert.match(js.headers['content-type'], /javascript/);
  });

  test('olmayan dosya 404', async () => {
    const r = await req('GET', '/yok-boyle-bir-dosya.js');
    assert.equal(r.status, 404);
  });

  test('server/ klasörü dışarıya verilmez', async () => {
    const r = await req('GET', '/server/server.js');
    assert.equal(r.status, 404);
  });

  test('path traversal reddedilir', async () => {
    for (const p of ['/../package.json', '/..%2f..%2fetc%2fpasswd', '/%2e%2e/%2e%2e/windows/win.ini']) {
      // Not: Node'un http istemcisi `..` segmentlerini normalize edebilir; bu yüzden ham istek kullanılıyor.
      const raw = await rawGet(p);
      const status = Number(raw.split(' ')[1]);
      assert.ok(status === 404 || status === 400, p + ' → ' + status + ' (' + raw.split('\r\n')[0] + ')');
      assert.ok(!/"name"\s*:/.test(raw), 'depo kökünde dosya sızdı: ' + p);
    }
  });
});
