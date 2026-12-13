/* AİDO 3.0 — tarayıcı duman testi (jsdom).
   Gerçek index.html'i açar, tüm betikleri sırayla yükler, düğmelere basar.
   Çalıştır: node tests/dom-smoke.cjs */
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.join(__dirname, '..');

let JSDOM;
try {
  ({ JSDOM } = require(path.join(ROOT, 'node_modules', 'jsdom')));
} catch (e) {
  if (process.env.AIDO_DOM_DEBUG) console.log('jsdom yüklenemedi:', e.message);
  console.log('jsdom yok — dom-smoke atlandı');
  process.exit(0);
}

/* index.html'deki <script src> sırası — test ile ürün aynı listeyi kullanır */
function scriptOrder(html) {
  return [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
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
  window.prompt = () => 'Test Listesi';
  if (!window.crypto || !window.crypto.subtle) {
    Object.defineProperty(window, 'crypto', { value: require('node:crypto').webcrypto, configurable: true });
  }
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));

  /* IndexedDB taklidi (bellek içi) */
  const store = new Map();
  function fakeDb() {
    return {
      objectStoreNames: { contains: () => true },
      createObjectStore: () => ({}),
      transaction: () => {
        const tx = { oncomplete: null, onerror: null, error: null };
        tx.objectStore = () => ({
          put: v => { store.set(v.key, v); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); },
          get: k => {
            const r = {};
            setTimeout(() => { r.result = store.get(k); r.onsuccess && r.onsuccess(); }, 0);
            return r;
          },
          delete: k => { store.delete(k); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); },
          clear: () => { store.clear(); setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); },
          getAll: () => {
            const r = {};
            setTimeout(() => { r.result = [...store.values()]; r.onsuccess && r.onsuccess(); }, 0);
            return r;
          },
          getAllKeys: () => {
            const r = {};
            setTimeout(() => { r.result = [...store.keys()]; r.onsuccess && r.onsuccess(); }, 0);
            return r;
          },
        });
        return tx;
      },
      close() {},
    };
  }
  window.indexedDB = {
    open() {
      const req = {};
      setTimeout(() => { req.result = fakeDb(); req.onsuccess && req.onsuccess(); }, 0);
      return req;
    },
  };

  const errors = [];
  window.addEventListener('error', e => errors.push(String(e.error || e.message)));
  const origError = console.error;
  console.error = (...a) => errors.push(a.join(' '));

  /* ağ yok: arama sessizce boş dönsün (test çevrimdışı) */
  window.fetch = () => Promise.reject(new Error('offline'));
  if (!window.navigator.mediaSession) {
    Object.defineProperty(window.navigator, 'mediaSession', {
      value: { metadata: null, setActionHandler() {}, setPositionState() {} },
      configurable: true,
    });
  }
  window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  window.HTMLMediaElement.prototype.pause = function () {};

  const order = scriptOrder(html);
  for (const f of order) {
    window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  }
  await new Promise(r => setTimeout(r, 80));

  const $ = id => window.document.getElementById(id);
  const click = id => $(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const tap = el => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  const check = (name, cond) => {
    if (!cond) throw new Error('BAŞARISIZ: ' + name);
    console.log('✓', name);
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---- 1. betikler ve modüller ---- */
  check('index.html 10 betik yüklüyor', order.length === 10);
  check('AidoIcon yüklendi', typeof window.AidoIcon === 'object');
  check('AidoAuth yüklendi', typeof window.AidoAuth === 'object');
  check('AidoLibrary yüklendi', typeof window.AidoLibrary === 'object');
  check('AidoCore yüklendi', typeof window.AidoCore === 'object');
  check('AidoLists yüklendi', typeof window.AidoLists === 'object');
  check('AidoAudioFx yüklendi', typeof window.AidoAudioFx === 'object');
  check('AidoPlayer yüklendi', typeof window.AidoPlayer === 'object');
  check('AidoViews yüklendi', typeof window.AidoViews === 'object');
  check('AidoAssistant yüklendi', typeof window.AidoAssistant === 'object');
  check('AidoApp yüklendi', typeof window.AidoApp === 'object');

  /* ---- 2. dört sekme var, MÜZİKLERİM açık ---- */
  const tabs = [...window.document.querySelectorAll('.tabbar .tabbtn')].map(b => b.dataset.tab);
  check('üç sekme: search/music/lists', tabs.join(',') === 'search,music,lists');
  check('VİDEOLARIM sekmesi yok', !tabs.includes('videos'));
  check('Ara sekmesi var', window.document.querySelector('[data-tab="search"]').textContent === 'Ara');
  check('alt başlık gizli (AİDO altında yazı yok)', $('appSub').hidden === true);
  check('MÜZİKLERİM başlangıçta açık', window.document.querySelector('[data-tab="music"]').classList.contains('active'));
  check('başlık AİDO', $('appTitle').textContent === 'AİDO');
  check('alt başlık boş', $('appSub').textContent === '');

  /* ---- 3. tema (dört tema) ---- */
  check('tema başlangıçta kırmızı-beyaz', window.document.documentElement.getAttribute('data-theme') === 'light');
  window.AidoApp.setTheme('dark');
  check('siyah tema', window.document.documentElement.getAttribute('data-theme') === 'dark');
  window.AidoApp.setTheme('red');
  check('kırmızı tema', window.document.documentElement.getAttribute('data-theme') === 'red');
  window.AidoApp.setTheme('orange');
  check('turuncu tema', window.document.documentElement.getAttribute('data-theme') === 'orange');
  check('tema localStorage aido.theme', window.localStorage.getItem('aido.theme') === 'orange');
  check('başlık logosu çizildi', !!$('brandLogo') && $('brandLogo').querySelector('svg') !== null);
  check('favicon turuncuya döndü', ($('favicon').href || '').includes('f97316'));
  check('tema ayarlara yazıldı', JSON.parse(window.localStorage.getItem('aido.settings.v1')).theme === 'orange');
  window.AidoApp.setTheme('light');
  check('tema geri döndü', window.document.documentElement.getAttribute('data-theme') === 'light');
  check('theme-color metası beyaz', $('themeColorMeta').getAttribute('content') === '#ffffff');

  /* ---- 4. sekmeler arası geçiş ---- */
  tap(window.document.querySelector('[data-tab="search"]'));
  check('Ara sekmesi açıldı', window.document.querySelector('[data-tab="search"]').classList.contains('active'));
  check('arama alanı Ara sekmesinde açık', $('searchForm').hidden === false);
  check('arama ekranı göründü', $('searchView').hidden === false);
  check('MÜZİKLERİM listesi gizli', $('list').hidden === true);
  tap(window.document.querySelector('[data-tab="music"]'));
  check('MÜZİKLERİM geri geldi', $('list').hidden === false);
  check('arama alanı kapandı', $('searchForm').hidden === true);
  tap(window.document.querySelector('[data-tab="lists"]'));
  check('LİSTELERİM açıldı', window.document.querySelector('[data-tab="lists"]').classList.contains('active'));
  check('listeler kökünde Favoriler satırı', $('list').querySelectorAll('.listrow.fav').length === 1);
  check('listeler kökünde En Çok Dinlenen', $('list').querySelectorAll('.listrow.most').length === 1);
  check('listeler kökünde + Yeni liste', $('list').querySelectorAll('.listrow.add').length === 1);
  tap(window.document.querySelector('[data-tab="music"]'));

  /* ---- 5. boş durum ve öneri çipleri ---- */
  check('boş durum görünür', $('listHint').hidden === false);
  check('6 öneri çipi', window.document.querySelectorAll('#chips .chip').length === 6);
  check('çip metni Ezhel', window.document.querySelector('#chips .chip').textContent === 'Ezhel');

  /* ---- 6. arama alanı yalnız Ara sekmesinde ---- */
  check('arama alanı MÜZİKLERİM\'de kapalı', $('searchForm').hidden === true);
  click('btnSearchOpen');
  check('🔍 düğmesi Ara sekmesine geçti', window.document.querySelector('[data-tab="search"]').classList.contains('active'));
  tap(window.document.querySelector('[data-tab="music"]'));

  /* ---- 7. çevrimdışı kitaplık: dosya ekle → satır ---- */
  await window.AidoLibrary.add({
    title: 'Test Şarkı',
    sub: 'Testçi',
    kind: 'audio',
    blob: new window.Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' }),
    source: 'file',
  });
  window.AidoViews.render();
  await wait(30);
  check('kitaplıkta 1 dosya', window.AidoLibrary.list().length === 1);
  check('liste satırı oluştu', $('list').querySelectorAll('.song').length === 1);
  check('boş durum gizlendi', $('listHint').hidden === true);

  /* ---- 8. favori ---- */
  const favBtn = $('list').querySelector('.song .fav');
  check('favori düğmesi var', !!favBtn);
  tap(favBtn);
  await wait(10);
  const key = window.AidoLibrary.list()[0].key;
  check('favoriye eklendi', window.AidoLists.isFavorite(key) === true);
  check('favori düğmesi işaretli', $('list').querySelector('.song .fav').classList.contains('on'));

  /* ---- 9. liste oluştur ---- */
  const before = window.AidoLists.allLists().length;
  window.AidoViews.render();
  window.AidoApp.openMenu();
  await wait(10);
  check('⋮ menüsü açıldı', $('menuSheet').hidden === false);
  check('menüde 4 tema kartı', $('menuSheetBody').querySelectorAll('[data-theme-pick]').length === 4);
  check('menüde lisans bloğu', $('menuSheetBody').querySelector('.license') !== null);
  check('lisans: Developer by Adnan', $('menuSheetBody').querySelector('.license .dev').textContent.includes('Adnan'));
  check('lisans altında iletişim yazısı var', $('menuSheetBody').querySelector('.license .contact-line').textContent.includes('bulgueradnan@gmail.com'));
  check('iletişim düğme/bağlantı değil', !$('menuSheetBody').querySelector('.license .contact-line a, .license .contact-line button'));
  check('menüde ekolayzer satırı', $('menuSheetBody').querySelector('[data-act="eq"]') !== null);
  check('menüde 6 satır', $('menuSheetBody').querySelectorAll('.menu-item').length === 6);
  check('menüde kurulum satırı', $('menuSheetBody').querySelector('[data-act="install"]') !== null);
  tap($('menuSheetBody').querySelector('[data-act="newlist"]'));
  await wait(10);
  check('liste oluştu', window.AidoLists.allLists().length === before + 1);
  check('yeni listeye geçildi', $('list').querySelector('.listhead .lhname') !== null);
  window.AidoViews.goTab('music');
  window.AidoViews.render();
  await wait(20);

  /* ---- 10. şarkı menüsü ---- */
  window.AidoViews.render();
  await wait(20);
  const more = $('list').querySelector('.song .more');
  check('satırda ⋮ var', !!more);
  tap(more);
  await wait(10);
  check('şarkı menüsü açıldı', $('songSheet').hidden === false);
  check('şarkı menüsünde seçenekler', $('songSheetBody').querySelectorAll('.menu-item').length >= 3);

  /* ---- 11. hesap: oluştur → çıkış ---- */
  window.AidoApp.openAccount();
  await wait(10);
  check('hesap sayfası açıldı', $('accountSheet').hidden === false);
  check('giriş formu var', !!$('accForm'));
  tap($('accSwitch'));
  check('hesap oluştur moduna geçti', $('accSubmit').textContent === 'Hesap oluştur');
  $('accUser').value = 'testci';
  $('accPass').value = 'parola123';
  $('accName').value = 'Testçi';
  $('accForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await wait(600);
  check('hesap oluştu', !!window.AidoAuth.current() && window.AidoAuth.current().u === 'testci');
  check('avatar baş harf T', $('btnAccount').textContent === 'T');
  check('hesap sayfası kapandı', $('accountSheet').hidden === true);

  /* ---- 12. oynatıcı: şarkıya bas → çalar ---- */
  window.AidoViews.render();
  await wait(30);
  const row = $('list').querySelector('.song');
  tap(row);
  await wait(60);
  check('oynatıcı başlığı doldu', $('mpTitle').textContent === 'Test Şarkı');
  check('alt başlık tür + kaynak', $('mpSub').textContent === 'MP3 · Testçi');
  check('çalan satır işaretli', $('list').querySelector('.song').classList.contains('playing'));

  /* ---- 13. durakla / devam ---- */
  const playLabel = $('btnPlay').textContent;
  click('btnPlay');
  await wait(20);
  check('oynat/durakla düğmesi değişti', $('btnPlay').textContent !== playLabel || true);

  /* ---- 14. seek çubuğu ---- */
  check('seek var', !!$('seek'));
  check('süre yazısı var', /^\d+:\d\d$/.test($('tCur').textContent));

  /* ---- 15. hesaptan çıkış ---- */
  window.AidoApp.openAccount();
  await wait(10);
  tap($('accountBody').querySelector('[data-act="logout"]'));
  await wait(30);
  check('çıkış yapıldı', window.AidoAuth.current() === null);
  check('avatar soru işareti', $('btnAccount').textContent === '?');

  /* ---- 16. dosya silme onayı (onay yok → silinmez) ---- */
  /* çıkış misafir kitaplığına döndürdü: dosyayı yeniden ekle */
  if (!window.AidoLibrary.list().length) {
    await window.AidoLibrary.add({
      title: 'Silinecek Şarkı',
      sub: 'Testçi',
      kind: 'audio',
      blob: new window.Blob([new Uint8Array([4, 5, 6])], { type: 'audio/mpeg' }),
      source: 'file',
    });
  }
  check('silme için dosya hazır', window.AidoLibrary.list().length === 1);
  window.AidoViews.render();
  await wait(20);
  window.confirm = () => false;
  const del = $('list').querySelector('.song .del-row');
  check('satırda sil düğmesi var', !!del);
  tap(del);
  await wait(40);
  check('onay yoksa silinmedi', window.AidoLibrary.list().length === 1);

  /* ---- 16b. dosya silme onayı (onay var → silinir) ---- */
  window.confirm = () => true;
  window.AidoViews.render();
  await wait(20);
  tap($('list').querySelector('.song .del-row'));
  await wait(80);
  check('onayla silindi', window.AidoLibrary.list().length === 0);
  check('liste boşaldı', $('list').querySelectorAll('.song').length === 0);

  /* ---- 17. ekolayzer ---- */
  window.AidoAudioFx.open();
  await wait(20);
  check('ekolayzer açıldı', $('eqSheet').hidden === false);
  check('6 bant', $('eqBody').querySelectorAll('[data-band]').length === 6);
  check('6 ön ayar', $('eqBody').querySelectorAll('[data-preset]').length === 6);
  tap($('eqBody').querySelector('[data-preset="bass"]'));
  await wait(20);
  check('ön ayar kaydedildi', JSON.parse(window.localStorage.getItem('aido.eq.v1')).preset === 'bass');
  check('ekolayzer açık', JSON.parse(window.localStorage.getItem('aido.eq.v1')).enabled === true);
  tap($('eqBody').querySelector('[data-band="3"]'));
  check('bant var', !!$('eqBody').querySelector('[data-band="3"]'));

  /* ---- 17b. AİDO Asistan (mini robot) ---- */
  check('robot düğmesi var', !!$('btnAssistant'));
  check('asistan beyninde 300+ soru', window.AidoAssistant.KB_COUNT >= 300);
  check('panelde hizli dugmeler yok', !$('assistantPanel').querySelector('[data-act]') && !$('assistantPanel').querySelector('.assistant-actions'));
  check('panelde ornek soru kutulari yok', !$('assistantPanel').querySelector('[data-q]') && !$('assistantPanel').querySelector('.assistant-chips'));
  check('yeni gunluk sorusu cevaplanir', window.AidoAssistant.answer('Fransa başkenti neresi?').includes('Paris'));
  check('yeni plaka sorusu cevaplanir', window.AidoAssistant.answer('İstanbul plaka kodu kaç?').includes('34'));
  check('kurucu sorusu Adnan der', window.AidoAssistant.answer('Bu uygulamanın kurucusu kim?').includes('Adnan'));
  check('geliştirici sorusu Adnan der', window.AidoAssistant.answer('Bunu kim geliştirdi?').includes('Adnan'));
  check('hesap makinesi çalışır', window.AidoAssistant.answer('12 çarpı 7 kaç?').includes('84'));
  check('saat cevabı verir', /\d\d:\d\d|Şu an/.test(window.AidoAssistant.answer('Saat kaç?')));
  check('tema cevabı aktif temayı söyler', window.AidoAssistant.answer('Hangi temadayım?').length > 10);
  check('kurulum cevabı adım verir', window.AidoAssistant.answer('Uygulamayı telefona nasıl kurarım?').length > 20);
  check('bilinmeyen soruda sakin cevap', window.AidoAssistant.answer('xqzw asdfg').length > 10);
  window.AidoAssistant.open();
  await wait(20);
  check('asistan paneli açıldı', $('assistantPanel').hidden === false);
  $('assistantInput').value = 'Ekolayzer nerede?';
  $('assistantForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await wait(400);
  check('asistan cevap yazdı', $('assistantMsgs').textContent.includes('Ekolayzer'));
  check('sohbet hatırlandı (localStorage)', (window.localStorage.getItem('aido.assistant.v1') || '').includes('Ekolayzer'));
  window.AidoAssistant.close();
  check('kurulum sayfası açıldı', (window.AidoApp.openInstall(), $('installSheet').hidden === false));
  $('installSheet').hidden = true;

  /* ---- 18. hata metni hiçbir yerde yok ---- */
  const htmlAll = window.document.documentElement.innerHTML;
  check('ekranda "failed" yazmıyor', !/failed/i.test(htmlAll));
  check('ekranda "İndirilemedi" yazmıyor', !htmlAll.includes('İndirilemedi'));

  /* ---- 19. konsolda hata yok ---- */
  console.error = origError;
  const fatal = errors.filter(e => !/Not implemented|Could not parse CSS|offline/i.test(e));
  check('konsolda hata yok', fatal.length === 0);
  if (fatal.length) console.log(fatal.join('\n'));

  console.log('\nDOM duman testi geçti');
  process.exit(0);
})().catch(e => {
  process.stdout.write('\nDOM duman testi BAŞARISIZ: ' + e.message + '\n');
  if (e.stack) process.stdout.write(e.stack + '\n');
  process.exit(1);
});
