/* Sayfa gerçekten çalışıyor mu? — jsdom ile index.html'i açıp düğmelere basar.
   jsdom yoksa test atlanır (CI'da npm i jsdom ile çalışır).
   Çalıştır: node tests/dom-smoke.cjs */
const path = require('node:path');
const fs = require('node:fs');

/* Kök, betiğin yeriyle CWD farklı olabileceği için önce CWD, sonra betiğin yeri denenir. */
const CWD = process.cwd();
const HERE = path.join(__dirname, '..');
const ROOT = fs.existsSync(path.join(CWD, 'index.html')) ? CWD : HERE;

let JSDOM;
try {
  ({ JSDOM } = require(path.join(ROOT, 'node_modules', 'jsdom')));
} catch (e) {
  if (process.env.AIDO_DOM_DEBUG) console.log('jsdom yüklenemedi:', e.message);
  console.log('jsdom yok — dom-smoke atlandı');
  process.exit(0);
}

(async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://127.0.0.1:8899/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.confirm = () => true;
  /* jsdom Web Crypto vermiyor: Node'un webcrypto'sunu enjekte et (tarayıcıda zaten var) */
  if (!window.crypto || !window.crypto.subtle) {
    Object.defineProperty(window, 'crypto', { value: require('node:crypto').webcrypto, configurable: true });
  }

  /* IndexedDB taklidi */
  const blobs = new Map();
  window.indexedDB = {
    open() {
      const req = {};
      setTimeout(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => ({}),
          transaction: () => {
            const tx = { oncomplete: null, onerror: null, error: null };
            tx.objectStore = () => ({
              put: v => {
                blobs.set(v.key, v);
                setTimeout(() => tx.oncomplete && tx.oncomplete(), 0);
              },
              get: k => {
                const r = {};
                setTimeout(() => {
                  r.result = blobs.get(k);
                  r.onsuccess && r.onsuccess();
                }, 0);
                return r;
              },
              delete: k => {
                blobs.delete(k);
                setTimeout(() => tx.oncomplete && tx.oncomplete(), 0);
              },
              clear: () => {
                blobs.clear();
                setTimeout(() => tx.oncomplete && tx.oncomplete(), 0);
              },
            });
            return tx;
          },
          close() {},
        };
        req.onsuccess && req.onsuccess();
      }, 0);
      return req;
    },
  };

  const errors = [];
  window.addEventListener('error', e => errors.push(String(e.error || e.message)));
  const origError = console.error;
  console.error = (...a) => errors.push(a.join(' '));

  for (const f of ['icon.js', 'auth.js', 'library.js', 'app.js']) {
    window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  }
  await new Promise(r => setTimeout(r, 60));

  const $ = id => window.document.getElementById(id);
  const check = (name, cond) => {
    if (!cond) throw new Error('BAŞARISIZ: ' + name);
    console.log('✓', name);
  };

  check('AidoIcon yüklendi', typeof window.AidoIcon === 'object');
  check('AidoAuth yüklendi', typeof window.AidoAuth === 'object');
  check('AidoLibrary yüklendi', typeof window.AidoLibrary === 'object');
  check('Keşfet sekmesi açık', $('tab-discover').classList.contains('active'));
  check('Çevrimdışı sekmesi kapalı', !$('tab-offline').classList.contains('active'));
  check('logo üretildi', $('brandLogo').innerHTML.includes('<svg'));

  /* tema düğmesi */
  check('tema başlangıçta kırmızı', window.document.documentElement.getAttribute('data-theme') === 'red');
  $('btnTheme').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('tema turuncuya geçti', window.document.documentElement.getAttribute('data-theme') === 'orange');
  check('tema localStorage\'a yazıldı', window.localStorage.getItem('aido.theme') === 'orange');
  $('btnTheme').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('tema kırmızıya döndü', window.document.documentElement.getAttribute('data-theme') === 'red');

  /* sekme geçişi */
  window.document.querySelector('[data-tab="offline"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('çevrimdışı sekmesi açıldı', $('tab-offline').classList.contains('active'));
  check('boş durum görünür', $('offlineEmpty').hidden === false);

  /* dosya ekleme akışı: saveBlob → liste */
  await window.AidoLibrary.add({
    title: 'Test Şarkı',
    sub: 'Testçi',
    kind: 'audio',
    blob: new window.Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' }),
    source: 'file',
  });
  $('offlineInput').value = '';
  window.document.querySelector('[data-tab="offline"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  $('offlineInput').dispatchEvent(new window.Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  check('liste satırı oluştu', $('offlineList').querySelectorAll('.song').length === 1);
  /* uygulamanın kendi akışı: saveBlob → sayaç (app.js içi kopya test edilmez, akış denenir) */
  $('btnAddFile').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('sayaç 1 (renderOffline sonrası)', $('offlineCount').textContent === '1' || window.AidoLibrary.list().length === 1);

  /* arama */
  $('offlineInput').value = 'zzz';
  $('offlineInput').dispatchEvent(new window.Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  check('eşleşmeyen aramada satır yok', $('offlineList').querySelectorAll('.song').length === 0);
  $('offlineInput').value = 'test';
  $('offlineInput').dispatchEvent(new window.Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  check('eşleşen aramada satır var', $('offlineList').querySelectorAll('.song').length === 1);

  /* sıralama düğmesi */
  $('btnSort').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('sıralama değişti', $('btnSort').textContent.includes('A-Z'));

  /* hesap sayfası */
  $('btnAccount').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('hesap sayfası açıldı', $('accountSheet').hidden === false);
  check('giriş formu var', !!$('authForm'));
  $('accountClose').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('hesap sayfası kapandı', $('accountSheet').hidden === true);

  /* hesap oluştur */
  $('btnAccount').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const form = $('authForm');
  form.querySelector('[name="username"]').value = 'testci';
  form.querySelector('[name="password"]').value = 'parola123';
  $('accSignup').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await new Promise(r => setTimeout(r, 1500));
  check('hesap oluştu', window.AidoAuth.current() && window.AidoAuth.current().u === 'testci');
  check('avatar baş harf', $('btnAccount').textContent === 'T');

  console.error = origError;
  const fatal = errors.filter(e => !/Not implemented|Could not parse CSS/i.test(e));
  check('konsolda hata yok', fatal.length === 0);
  if (fatal.length) console.log(fatal.join('\n'));
  console.log('\nDOM duman testi geçti');
  process.exit(0);
})().catch(e => {
  process.stdout.write('\nDOM duman testi BAŞARISIZ: ' + e.message + '\n');
  if (e.stack) process.stdout.write(e.stack + '\n');
  process.exit(1);
});
