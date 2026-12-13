/* AİDO marka simgesi — tema rengine göre üretilir.
   Hem sayfa logosu, hem favicon, hem uygulama ikonu aynı kaynaktan gelir. */
(function () {
  'use strict';

  const THEMES = {
    red: { primary: '#e11d2e', deep: '#a10f1e', name: 'Kırmızı' },
    orange: { primary: '#f97316', deep: '#c2410c', name: 'Turuncu' },
  };

  function markSvg(size, theme, opts) {
    const t = THEMES[theme] || THEMES.red;
    const o = opts || {};
    const id = "g" + Math.random().toString(36).slice(2, 8);
    const sc = o.maskable ? 0.7 : 1;
    const off = (size * (1 - sc)) / 2;
    const u = v => v * size;
    const bg = o.maskable ? "" : `<rect width="${size}" height="${size}" rx="${size * 0.24}" fill="url(#${id})"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="AİDO">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${t.primary}"/><stop offset="1" stop-color="${t.deep}"/></linearGradient></defs>
${bg}
<g transform="translate(${off} ${off}) scale(${sc})" fill="#fff">
  <polygon points="${u(0.37)},${u(0.27)} ${u(0.77)},${u(0.17)} ${u(0.77)},${u(0.285)} ${u(0.37)},${u(0.385)}"/>
  <rect x="${u(0.37)}" y="${u(0.27)}" width="${u(0.047)}" height="${u(0.45)}"/>
  <rect x="${u(0.723)}" y="${u(0.17)}" width="${u(0.047)}" height="${u(0.46)}"/>
  <ellipse cx="${u(0.342)}" cy="${u(0.715)}" rx="${u(0.108)}" ry="${u(0.078)}" transform="rotate(-18 ${u(0.342)} ${u(0.715)})"/>
  <ellipse cx="${u(0.695)}" cy="${u(0.625)}" rx="${u(0.1)}" ry="${u(0.072)}" transform="rotate(-18 ${u(0.695)} ${u(0.625)})"/>
</g></svg>`;
  }

  function markDataUri(theme, opts) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markSvg(96, theme, opts));
  }

  function applyBrand(theme) {
    const t = THEMES[theme] || THEMES.red;
    const logo = document.getElementById('brandLogo');
    if (logo) logo.innerHTML = markSvg(96, theme);
    const fav = document.getElementById('favicon');
    if (fav) fav.href = markDataUri(theme);
    const meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', t.primary);
    const dot = document.getElementById('themeDot');
    if (dot) dot.style.background = t.primary;
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    if (apple) apple.href = markDataUri(theme);
  }

  /* PNG üret (manifest / uygulama ikonu için) */
  function markPng(size, theme, opts) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        c.getContext('2d').drawImage(img, 0, 0, size, size);
        c.toBlob(b => resolve(b), 'image/png');
      };
      img.onerror = () => resolve(null);
      img.src = markDataUri(theme, opts);
    });
  }

  window.AidoIcon = { THEMES, markSvg, markDataUri, markPng, applyBrand };

  /* Yapım aşaması kartındaki logo: sayfa açılır açılmaz temayı uygula ki
     örtü doğru renkte görünsün (app.js henüz yüklenmemiş olabilir). */
  try {
    const t = localStorage.getItem('aido.theme') === 'orange' ? 'orange' : 'red';
    document.documentElement.setAttribute('data-theme', t);
    const bl = document.getElementById('buildLogo');
    if (bl) bl.innerHTML = markSvg(96, t);
  } catch { /* yok say */ }
})();
