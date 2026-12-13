/* AİDO 3.0 — gerçek tarayıcıda uçtan uca test (Electron).
   Sayfayı dosyadan açar, düğmelere basar, arama yapar, gerçek bir şarkı indirir,
   çalar, ekran görüntüsü alır. Çalıştır:
     npx electron tools/e2e.cjs
   Çıktı: $TMPDIR/aido-e2e-*.png + konsol raporu. */
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');
const OUT = process.env.TMPDIR || os.tmpdir();
const errors = [];
const results = [];
const shot = async (win, name) => {
  try {
    const img = await win.webContents.capturePage();
    const p = path.join(OUT, 'aido-e2e-' + name + '.png');
    fs.writeFileSync(p, img.toPNG());
    results.push(['ekran', name, p]);
    return p;
  } catch (e) {
    results.push(['ekran-hata', name, e.message]);
    return null;
  }
};

app.commandLine.appendSwitch('disable-features', 'OutOfBlinkCors');
app.commandLine.appendSwitch('allow-file-access-from-files');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 430,
    height: 900,
    show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, webSecurity: false },
  });

  win.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2) errors.push('CONSOLE: ' + message);
  });
  win.webContents.on('render-process-gone', (_e, d) => errors.push('CRASH: ' + JSON.stringify(d)));
  win.webContents.on('did-fail-load', (_e, code, desc, url) => errors.push('LOAD: ' + code + ' ' + desc + ' ' + url));

  /* http üzerinden aç: service worker, CORS ve fetch yerel sunucudaki gibi davransın */
  const url = 'http://127.0.0.1:8787/';
  try {
    await win.loadURL(url);
  } catch (e) {
    errors.push('SUNUCU YOK: ' + e.message);
    console.log('Önce sunucuyu başlat: npm start');
    app.exit(3);
    return;
  }
  await new Promise(r => setTimeout(r, 900));

  const js = s => win.webContents.executeJavaScript(s, true);

  /* 1. modüller yüklendi mi */
  results.push(['modüller', await js(`[
    typeof window.AidoCore, typeof window.AidoLists, typeof window.AidoPlayer,
    typeof window.AidoViews, typeof window.AidoApp
  ].join(',')`)]);

  /* 2. dört sekme + başlık */
  results.push(['sekmeler', await js(
    `[...document.querySelectorAll('.tabbar .tabbtn')].map(b=>b.textContent).join('|')`)]);
  results.push(['alt-başlık-gizli', await js(`document.getElementById('appSub').hidden`)]);
  results.push(['tema', await js(`document.documentElement.getAttribute('data-theme')`)]);

  await shot(win, '01-bos');

  /* 3. Ara sekmesine geç */
  await js(`document.querySelector('[data-tab="search"]').click()`);
  await new Promise(r => setTimeout(r, 300));
  results.push(['arama-sekmesi', await js(`!document.getElementById('searchView').hidden`)]);

  /* 4. GERÇEK arama (sunucu 8787 ayakta olmalı) */
  await js(`(() => {
    const i = document.getElementById('globalSearch');
    i.value = 'ezhel';
    document.getElementById('searchForm').dispatchEvent(new Event('submit', {bubbles:true, cancelable:true}));
    return true;
  })()`);
  let rows = 0;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 500));
    rows = await js(`document.querySelectorAll('#searchResults .song.result').length`);
    if (rows > 0) break;
  }
  results.push(['arama-sonuç-satırı', rows]);
  await shot(win, '02-arama');

  if (rows > 0) {
    /* 5. sonucun başlığı + indirme düğmeleri */
    results.push(['ilk-sonuç', await js(
      `document.querySelector('#searchResults .song.result .title').textContent.slice(0,60)`)]);

    /* 6. ♫ İndir → gerçek indirme (30 sn'ye kadar bekle) */
    const clicked = await js(`(() => {
      const b = document.querySelector('#searchResults .song.result .dlbtn.mp3');
      if (!b) return false;
      b.click();
      return true;
    })()`);
    results.push(['mp3-düğmesi-bulundu', clicked]);
    /* köprü (yerel sunucu) görüldü mü? */
    await new Promise(r => setTimeout(r, 300));
    results.push(['köprü', await js(`window.AidoCore.bridgeAlive()`)]);
    results.push(['toast', await js(`document.getElementById('toast').textContent`)]);
    results.push(['kitaplık-meta', await js(`localStorage.getItem('aido.library.guest')`)]);
    await shot(win, '03-indiriliyor');

    let libCount = 0;
    let dbg = '';
    for (let i = 0; i < 90; i++) {
      await new Promise(r => setTimeout(r, 1000));
      libCount = await js(`window.AidoLibrary.list().length`);
      if (i === 3) {
        dbg = await js(`JSON.stringify({
          st: document.getElementById('searchStatus').textContent,
          toast: document.getElementById('toast').textContent,
          btn: (document.querySelector('#searchResults .song.result .dlbtn.mp3')||{}).textContent
        })`);
        results.push(['indirme-durumu-3sn', dbg]);
      }
      if (libCount > 0) break;
    }
    results.push(['indirilen-dosya', libCount]);
    await shot(win, '04-indirildi');

    if (libCount > 0) {
      /* 7. MÜZİKLERİM'de göründü mü, çalıyor mu */
      await js(`window.AidoViews.goTab('music')`);
      await new Promise(r => setTimeout(r, 400));
      results.push(['müziklerim-satırı', await js(`document.querySelectorAll('#list .song').length`)]);
      await shot(win, '05-muziklerim');

      /* çal */
      await js(`document.querySelector('#list .song').click()`);
      await new Promise(r => setTimeout(r, 2500));
      results.push(['çalıyor', await js(`(() => {
        const a = document.getElementById('audio');
        return JSON.stringify({ paused: a.paused, t: Math.round(a.currentTime), dur: Math.round(a.duration || 0) });
      })()`)]);
      results.push(['oynatıcı-başlık', await js(`document.getElementById('mpTitle').textContent`)]);
      await shot(win, '06-caliyor');

      /* 8. sonraki şarkı düğmesi */
      await js(`document.getElementById('btnNext').click()`);
      await new Promise(r => setTimeout(r, 800));

      /* 9. seek */
      results.push(['seek', await js(`(() => {
        const s = document.getElementById('seek');
        s.value = 500;
        s.dispatchEvent(new Event('input', {bubbles:true}));
        const a = document.getElementById('audio');
        return JSON.stringify({ t: Math.round(a.currentTime), dur: Math.round(a.duration || 0) });
      })()`)]);
    }
  }

  /* 10. ayarlar: dört tema + ekolayzer + lisans */
  await js(`document.getElementById('btnMenu').click()`);
  await new Promise(r => setTimeout(r, 300));
  await shot(win, '07-ayarlar');
  results.push(['tema-kartı', await js(`document.querySelectorAll('#menuSheetBody [data-theme-pick]').length`)]);
  results.push(['lisans', await js(`document.querySelector('#menuSheetBody .license .dev').textContent`)]);
  for (const t of ['light', 'dark', 'red', 'orange']) {
    await js(`document.querySelector('#menuSheetBody [data-theme-pick="${t}"]').click()`);
    await new Promise(r => setTimeout(r, 250));
    results.push(['tema-' + t, await js(`document.documentElement.getAttribute('data-theme')`)]);
    await shot(win, '08-tema-' + t);
  }
  /* ekolayzer */
  await js(`document.querySelectorAll('.sheet').forEach(s => s.hidden = true)`);
  await new Promise(r => setTimeout(r, 150));
  await js(`window.AidoAudioFx.open()`);
  await new Promise(r => setTimeout(r, 350));
  results.push(['ekolayzer-bant', await js(`document.querySelectorAll('#eqBody [data-band]').length`)]);
  results.push(['ekolayzer-hazır', await js(`!!document.getElementById('eqSheet') && !document.getElementById('eqSheet').hidden`)]);
  results.push(['ekolayzer-tanı', await js(`JSON.stringify({
    fx: typeof window.AidoAudioFx,
    sheets: [...document.querySelectorAll('.sheet')].map(s => s.id + ':' + (s.hidden ? 'gizli' : 'AÇIK')).join(','),
    bodyLen: (document.getElementById('eqBody')||{}).innerHTML ? document.getElementById('eqBody').innerHTML.length : 0
  })`)]);
  await js(`document.querySelector('#eqBody [data-preset="bass"]').click()`);
  await new Promise(r => setTimeout(r, 250));
  results.push(['ekolayzer-önayar', await js(`JSON.parse(localStorage.getItem('aido.eq.v1')).preset`)]);
  await new Promise(r => setTimeout(r, 400));
  results.push(['ekolayzer-görünürlük', await js(`(() => {
    const sh = document.getElementById('eqSheet');
    const cs = getComputedStyle(sh);
    const card = sh.querySelector('.sheet-card');
    const r = card.getBoundingClientRect();
    return JSON.stringify({ display: cs.display, vis: cs.visibility, op: cs.opacity, z: cs.zIndex,
      top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) });
  })()`)]);
  await shot(win, '09-ekolayzer');
  await js(`document.querySelectorAll('.sheet').forEach(s => s.hidden = true)`);

  /* 10b. AIDO Asistan (sag alt robot) */
  await js(`window.AidoApp.setTheme('light')`);
  await new Promise(r => setTimeout(r, 200));
  await js(`document.getElementById('btnAssistant').click()`);
  await new Promise(r => setTimeout(r, 300));
  results.push(['asistan-panel', await js(`!document.getElementById('assistantPanel').hidden`)]);
  results.push(['asistan-beyin', await js(`window.AidoAssistant.KB_COUNT`)]);
  results.push(['asistan-kurucu', await js(`window.AidoAssistant.answer('Bu uygulamanın kurucusu kim?')`)]);
  results.push(['asistan-hesap', await js(`window.AidoAssistant.answer('12 çarpı 7 kaç?')`)]);
  await js(`(() => { const i=document.getElementById('assistantInput'); i.value='Uygulamayı telefona nasıl kurarım?'; document.getElementById('assistantForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); })()`);
  await new Promise(r => setTimeout(r, 700));
  await shot(win, '12-asistan');
  await js(`window.AidoAssistant.close(); window.AidoApp.openInstall()`);
  await new Promise(r => setTimeout(r, 350));
  results.push(['kurulum-sayfası', await js(`!document.getElementById('installSheet').hidden`)]);
  await shot(win, '13-kurulum');
  await js(`document.querySelectorAll('.sheet').forEach(s => s.hidden = true)`);

  /* 11. LİSTELERİM */
  await js(`window.AidoViews.goTab('lists')`);
  await new Promise(r => setTimeout(r, 300));
  await shot(win, '09-listelerim');
  results.push(['liste-satırları', await js(`document.querySelectorAll('#list .listrow').length`)]);

  /* 12. telefonda: dar ekran (390x844) */
  win.setSize(390, 844);
  await new Promise(r => setTimeout(r, 500));
  await js(`window.AidoViews.goTab('music')`);
  await new Promise(r => setTimeout(r, 300));
  await shot(win, '10-telefon');

  /* 13. masaüstü: geniş ekran */
  win.setSize(1280, 860);
  await new Promise(r => setTimeout(r, 600));
  await shot(win, '11-masaustu');

  /* rapor */
  console.log('\n===== AİDO E2E =====');
  for (const [k, v] of results) console.log('·', k, '→', v);
  const fatal = errors.filter(e => !/Autofill|DevTools|Electron Security/i.test(e));
  console.log('\nhata sayısı:', fatal.length);
  fatal.slice(0, 20).forEach(e => console.log('  !', e));
  console.log('ekran görüntüleri:', OUT);
  app.exit(fatal.length ? 1 : 0);
}).catch(e => {
  console.log('E2E ÇÖKTÜ:', e && e.stack || e);
  app.exit(2);
});
