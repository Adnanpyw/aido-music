/* AİDO — açılış, menü, hesap, ayarlar.
   Dört sekme (VİDEOLARIM · MYT · MÜZİKLERİM · LİSTELERİM), alt oynatıcı,
   kişisel listeler, indirme. Tüm veriler cihazda (IndexedDB + localStorage). */
(() => {
  'use strict';

  const C = window.AidoCore;
  const { $, state, toast, escapeHtml, readSettings, writeSettings } = C;

  /* ---------------- tema ---------------- */
  const THEME_META = {
    light: { color: '#ffffff', label: 'Kırmızı-beyaz' },
    dark: { color: '#0a0a0b', label: 'Siyah' },
    red: { color: '#0e2b45', label: 'Kırmızı' },
    orange: { color: '#f97316', label: 'Turuncu' },
  };

  function applyTheme(name) {
    const t = THEME_META[name] ? name : 'light';
    document.documentElement.setAttribute('data-theme', t);
    writeSettings({ theme: t });
    try { localStorage.setItem('aido.theme', t); } catch { /* yok say */ }
    const meta = $('themeColorMeta');
    if (meta) meta.setAttribute('content', THEME_META[t].color);
    try {
      if (window.AidoIcon) window.AidoIcon.applyBrand(t === 'orange' ? 'orange' : 'red');
      if (meta) meta.setAttribute('content', THEME_META[t].color);
    } catch { /* logo guncellenemese de tema uygulanir */ }
    return t;
  }

  function setTheme(t) {
    applyTheme(t);
    if (window.AidoViews) window.AidoViews.render();
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'light';
  }

  /* ---------------- hesap ---------------- */
  function updateAvatar() {
    const me = window.AidoAuth ? window.AidoAuth.current() : null;
    const av = $('btnAccount');
    if (av) av.textContent = me ? String(me.name || me.u || '?').slice(0, 1).toUpperCase() : '?';
  }

  function accountBodyHtml() {
    const me = window.AidoAuth ? window.AidoAuth.current() : null;
    if (me) {
      const plays = window.AidoLists.totalPlays();
      return '<h3>Hesap</h3>' +
        '<p class="sheet-sub">' + escapeHtml(me.name || me.u) + ' · @' + escapeHtml(me.u) + '</p>' +
        '<div class="statgrid">' +
        '<div class="stat"><b>' + window.AidoLibrary.list().length + '</b><span>şarkı</span></div>' +
        '<div class="stat"><b>' + window.AidoLists.favorites().length + '</b><span>favori</span></div>' +
        '<div class="stat"><b>' + plays + '</b><span>dinleme</span></div>' +
        '</div>' +
        '<div class="menu-list">' +
        '<button class="menu-item" data-act="theme"><span>Tema değiştir</span><span>' +
          (document.documentElement.getAttribute('data-theme') === 'orange' ? 'turuncu' : 'mavi') + '</span></button>' +
        '<button class="menu-item danger" data-act="logout"><span>Çıkış yap</span><span>↩</span></button>' +
        '</div>';
    }
    return '<h3>Giriş yap</h3>' +
      '<p class="sheet-sub">Hesap cihazında kalır; kitaplığın hesaba özel olur.</p>' +
      '<form id="accForm" class="form">' +
      '<label>Kullanıcı adı<input id="accUser" autocomplete="username" required /></label>' +
      '<label>Parola<input id="accPass" type="password" autocomplete="current-password" required /></label>' +
      '<label class="acc-name" hidden>Adın<input id="accName" autocomplete="name" /></label>' +
      '<div class="form-row"><button class="primary" type="submit" id="accSubmit">Giriş</button>' +
      '<button class="ghost" type="button" id="accSwitch">Hesap oluştur</button></div>' +
      '</form>';
  }

  function openAccount() {
    const sheet = $('accountSheet');
    const body = $('accountBody');
    if (!sheet || !body) return;
    body.innerHTML = accountBodyHtml();
    sheet.hidden = false;
    wireAccount();
  }
  function closeAccount() {
    const sheet = $('accountSheet');
    if (sheet) sheet.hidden = true;
  }

  function wireAccount() {
    const body = $('accountBody');
    if (!body) return;
    const me = window.AidoAuth ? window.AidoAuth.current() : null;
    if (me) {
      body.querySelectorAll('.menu-item').forEach(b => b.addEventListener('click', () => {
        if (b.dataset.act === 'theme') { openMenu(); }
        if (b.dataset.act === 'logout') {
          window.AidoAuth.logout();
          closeAccount();
          updateAvatar();
          window.AidoViews.render();
          toast('Çıkış yapıldı');
        }
      }));
      return;
    }
    let mode = 'login';
    const sw = body.querySelector('#accSwitch');
    const submit = body.querySelector('#accSubmit');
    const nameRow = body.querySelector('.acc-name');
    if (sw) sw.addEventListener('click', () => {
      mode = mode === 'login' ? 'signup' : 'login';
      if (nameRow) nameRow.hidden = mode !== 'signup';
      if (submit) submit.textContent = mode === 'login' ? 'Giriş' : 'Hesap oluştur';
      sw.textContent = mode === 'login' ? 'Hesap oluştur' : 'Giriş yap';
    });
    const form = body.querySelector('#accForm');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault();
      const username = body.querySelector('#accUser').value.trim();
      const password = body.querySelector('#accPass').value;
      const name = (body.querySelector('#accName') && body.querySelector('#accName').value.trim()) || username;
      if (submit) { submit.disabled = true; submit.textContent = '…'; }
      try {
        if (mode === 'login') await window.AidoAuth.login(username, password);
        else await window.AidoAuth.signup({ username, password, name });
        /* misafirken indirilenler hesaba taşınır (eski sürümün davranışı) */
        let moved = 0;
        try { moved = window.AidoAuth.adoptGuestLibrary() || 0; } catch { /* yok say */ }
        closeAccount();
        updateAvatar();
        window.AidoViews.render();
        toast('Hoş geldin ' + ((window.AidoAuth.current() || {}).name || '') +
          (moved ? ' · ' + moved + ' şarkı hesabına taşındı' : ''));
      } catch (err) {
        toast(accountError(err));
      } finally {
        if (submit) { submit.disabled = false; submit.textContent = mode === 'login' ? 'Giriş' : 'Hesap oluştur'; }
      }
    });
  }

  function accountError(e) {
    const code = String((e && e.message) || e);
    const map = {
      'auth.err.user': 'Kullanıcı adı 3-20 karakter olmalı (harf, rakam, _ .).',
      'auth.err.pw': 'Parola en az 6 karakter olmalı.',
      'auth.err.taken': 'Bu kullanıcı adı alınmış.',
      'auth.err.credentials': 'Kullanıcı adı ya da parola hatalı.',
      'auth.err.secure': 'Bu tarayıcı güvenli parola saklamayı desteklemiyor.',
      'auth.err.storage': 'Depolama yazılamıyor (gizli sekme olabilir).',
    };
    return map[code] || 'Bir şeyler ters gitti, bir kez daha dene.';
  }

  /* ---------------- ⋮ menü / ayarlar ---------------- */
  function themeGridHtml() {
    const cur = currentTheme();
    const items = [
      ['light', 'sw-light', 'Kırmızı-beyaz'],
      ['dark', 'sw-dark', 'Siyah'],
      ['red', 'sw-red', 'Kırmızı'],
      ['orange', 'sw-orange', 'Turuncu'],
    ];
    return '<div class="themegrid">' + items.map(([k, cls, label]) =>
      '<button class="themecard' + (cur === k ? ' on' : '') + '" type="button" data-theme-pick="' + k + '">' +
      '<span class="swatch ' + cls + '"></span>' + escapeHtml(label) + '</button>').join('') + '</div>';
  }

  function licenseHtml() {
    return '<div class="license">' +
      '<div class="lmark logo">' + (window.AidoIcon ? window.AidoIcon.markSvg(96, currentTheme() === 'orange' ? 'orange' : 'red') : 'A') + '</div>' +
      '<h4>AİDO · Müzik</h4>' +
      '<p class="dev">Developer by <span>Adnan</span></p>' +
      '<p>Creator by <span>Adnan</span> · © 2026 Adnan Devs</p>' +
      '<p>Bu uygulama kişisel kullanım için geliştirildi. İndirdiğin içeriklerin hakları' +
      ' ait olduğu sanatçı ve yapımcılara aittir.</p>' +
      '<p class="contact-line">İletişim: bulgueradnan@gmail.com</p>' +
      '</div>';
  }

  function openMenu() {
    const sheet = $('menuSheet');
    const body = $('menuSheetBody');
    if (!sheet || !body) return;
    const lib = window.AidoLibrary.list();
    const videos = lib.filter(x => x.kind === 'mp4').length;
    const audio = lib.length - videos;
    const eq = window.AidoAudioFx ? window.AidoAudioFx.read() : null;
    body.innerHTML =
      '<h3>Ayarlar</h3>' +
      '<p class="sheet-sub">' + lib.length + ' dosya · ' + audio + ' ses · ' + videos + ' video</p>' +

      '<div class="sheet-group"><p class="sheet-label">Tema</p>' + themeGridHtml() + '</div>' +

      '<div class="sheet-group"><p class="sheet-label">Ses</p><div class="menu-list">' +
      '<button class="menu-item" data-act="eq"><span>Ekolayzer</span><span class="menu-state">' +
        (eq && eq.enabled ? 'açık' : 'kapalı') + '</span></button>' +
      '</div></div>' +

      '<div class="sheet-group"><p class="sheet-label">Kitaplık</p><div class="menu-list">' +
      '<button class="menu-item" data-act="addfile"><span>Dosya ekle (MP3/MP4)</span><span>⤓</span></button>' +
      '<button class="menu-item" data-act="newlist"><span>Yeni liste</span><span>＋</span></button>' +
      '<button class="menu-item" data-act="account"><span>Hesap</span><span class="menu-state">' +
        escapeHtml((window.AidoAuth.current() || {}).name || (window.AidoAuth.current() || {}).u || 'giriş') +
      '</span></button>' +
      '<button class="menu-item" data-act="storage"><span>Depolama</span><span class="menu-state" id="menuStorage">…</span></button>' +
      '</div></div>' +

      '<div class="sheet-group"><p class="sheet-label">Uygulama</p><div class="menu-list">' +
      '<button class="menu-item" data-act="install"><span>Uygulamayı indir / kur</span><span class="menu-state">' + (isStandalone() ? 'kuruldu' : '⤓') + '</span></button>' +
      '</div></div>' +

      '<div class="sheet-group"><p class="sheet-label">Lisans</p>' + licenseHtml() + '</div>';
    sheet.hidden = false;

    window.AidoLibrary.usage().then(u => {
      const el = $('menuStorage');
      if (el) el.textContent = u.quota ? C.fmtSize(u.used) + ' / ' + C.fmtSize(u.quota) : '—';
    });

    body.querySelectorAll('[data-theme-pick]').forEach(b => b.addEventListener('click', () => {
      setTheme(b.dataset.themePick);
      body.querySelectorAll('[data-theme-pick]').forEach(x =>
        x.classList.toggle('on', x.dataset.themePick === b.dataset.themePick));
    }));

    body.querySelectorAll('.menu-item').forEach(b => b.addEventListener('click', () => {
      const act = b.dataset.act;
      sheet.hidden = true;
      if (act === 'addfile') { const fi = $('fileInput'); if (fi) fi.click(); }
      if (act === 'newlist') createListPrompt();
      if (act === 'account') openAccount();
      if (act === 'install') { installApp(); }
      if (act === 'eq') { if (window.AidoAudioFx) window.AidoAudioFx.open(); }
      if (act === 'storage') {
        window.AidoLibrary.usage().then(u => {
          toast(u.quota ? 'Kullanılan: ' + C.fmtSize(u.used) + ' / ' + C.fmtSize(u.quota) : 'Dosyalar bu cihazda saklanır.');
        });
      }
    }));
  }

  function createListPrompt() {
    const name = window.prompt('Liste adı:', '');
    if (!name || !name.trim()) return;
    const l = window.AidoLists.create(name);
    if (l) {
      toast('Liste oluşturuldu');
      window.AidoViews.goTab('lists');
      state.activeList = l.id;
      window.AidoViews.render();
    }
  }

  /* ---------------- uygulamayı indir / kur (PWA) ---------------- */
  let deferredInstall = null;
  function isStandalone() {
    try { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!navigator.standalone; } catch { return false; }
  }
  function platformKind() {
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    return 'desktop';
  }
  function installStepsHtml() {
    const k = platformKind();
    if (isStandalone()) return '<p class="sheet-sub">AİDO zaten uygulama olarak kurulu; bu simgeden açıyorsun.</p>';
    if (k === 'android') return '<ol class="install-steps"><li>Sağ üstteki <b>⋮</b> menüsünden <b>“Uygulamayı yükle”</b> ya da <b>“Ana ekrana ekle”</b>yi seç.</li><li><b>Yükle</b> de; AİDO ana ekranında uygulama simgesi olur.</li><li>Sonra simgeden aç, tarayıcı çubuğu olmadan kullan.</li></ol>' +
      (deferredInstall ? '<button class="primary" type="button" id="installNow" style="width:100%">⤓ Hemen yükle</button>' : '<p class="sheet-sub">Bir kez siteyi yükledikten sonra kurulum düğmesi burada da çıkar.</p>');
    if (k === 'ios') return '<ol class="install-steps"><li>Safari’de alttaki <b>Paylaş</b> simgesine dokun.</li><li><b>Ana Ekrana Ekle</b>yi seç.</li><li><b>Ekle</b> de; AİDO uygulama simgesi olarak belirir.</li></ol>';
    return '<ol class="install-steps"><li>Adres çubuğundaki <b>yükle ⤓</b> simgesine dokun ya da ⋮ menüsünden <b>“Uygulamayı yükle”</b> de.</li><li>AİDO masaüstünde kendi penceresinde açılır.</li></ol>' +
      (deferredInstall ? '<button class="primary" type="button" id="installNow" style="width:100%">⤓ Hemen yükle</button>' : '');
  }
  function openInstall() {
    const sheet = $('installSheet'); const body = $('installBody'); if (!sheet || !body) return;
    body.innerHTML = '<h3>Uygulamayı indir</h3><p class="sheet-sub">AİDO’yu telefona ya da masaüstüne uygulama gibi kur.</p>' + installStepsHtml();
    sheet.hidden = false;
    const b = $('installNow'); if (b) b.addEventListener('click', () => installApp());
  }
  async function installApp() {
    if (isStandalone()) { toast('AİDO zaten kurulu'); return; }
    if (deferredInstall) {
      try {
        deferredInstall.prompt();
        const c = await deferredInstall.userChoice;
        if (c && c.outcome === 'accepted') toast('AİDO kuruluyor…');
        deferredInstall = null;
        return;
      } catch { /* yönerge sayfasına düş */ }
    }
    openInstall();
  }

  /* ---------------- bağlama ---------------- */
  function bind() {
    const s = readSettings();
    applyTheme(s.theme);

    /* 🔍 → Ara sekmesine geç (arama ayrı ekran) */
    const searchOpen = $('btnSearchOpen');
    if (searchOpen) searchOpen.addEventListener('click', () => window.AidoViews.goTab('search'));

    const newList = $('btnNewList');
    if (newList) newList.addEventListener('click', createListPrompt);
    const menu = $('btnMenu');
    if (menu) menu.addEventListener('click', openMenu);

    const acc = $('btnAccount');
    if (acc) acc.addEventListener('click', openAccount);
    const accClose = $('accountClose');
    if (accClose) accClose.addEventListener('click', closeAccount);
    const accSheet = $('accountSheet');
    if (accSheet) accSheet.addEventListener('click', e => { if (e.target === accSheet) closeAccount(); });

    document.querySelectorAll('.sheet [data-close]').forEach(b => b.addEventListener('click', () => {
      const sheet = b.closest('.sheet');
      if (sheet) sheet.hidden = true;
    }));

    window.AidoViews.bindViews();
    window.AidoPlayer.bindPlayer();

    /* PWA kurulum: düğme her zaman görünür; hazırsa tek dokunuşla kurulur */
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
    window.addEventListener('appinstalled', () => { deferredInstall = null; toast('AİDO kuruldu'); });
    const instBtn = $('btnInstall');
    if (instBtn) instBtn.addEventListener('click', installApp);

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  }

  /* ---------------- açılış ---------------- */
  async function boot() {
    bind();
    window.AidoPlayer.updateShuffleRepeat();
    window.AidoPlayer.updatePlayBtn();
    window.AidoPlayer.setNowPlaying(null);
    window.AidoViews.render();
    updateAvatar();

    /* köprü varsa sessizce bilinsin (arama hızlanır); yoksa hiçbir şey bozulmaz */
    C.bridgeAlive().catch(() => {});

    /* kitaplık kalıcı olsun: uygulama kapansa da dosyalar silinmesin */
    C.requestPersistence().then(ok => {
      const note = $('persistNote');
      if (note) note.hidden = !!ok;
    }).catch(() => {});

    /* son çalınan hazır olsun (devam etmek için) */
    const last = window.AidoLists.lastPlayed();
    if (last && last.key && window.AidoLibrary.list().some(x => x.key === last.key)) {
      window.AidoPlayer.setNowPlaying(window.AidoLibrary.list().find(x => x.key === last.key));
    }
  }

  window.AidoApp = { boot, applyTheme, setTheme, currentTheme, openAccount, openMenu, updateAvatar, installApp, openInstall, isStandalone };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
