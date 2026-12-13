/* AİDO — uygulama durumu, yerel köprü keşfi ve yardımcılar.
   app.js, player.js ve views.js bunu paylaşır (window.AidoCore). */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  /* ---------------- durum ---------------- */
  const state = {
    tab: 'music',
    results: [],
    queue: [],
    index: -1,
    playing: false,
    sort: 'custom',
    objectUrl: null,
    currentKey: null,
    currentItem: null,
    view: 'root',          // listelerim içinde: root | list:<id> | favorites | most
    activeList: null,
    favoritesOnly: false,
    searchQ: '',
    bridge: null,          // ayakta olan köprü adresi ya da false
    libTab: 'songs',       // songs | artists | albums
  };

  /* ---------------- ayarlar ---------------- */
  const SETTINGS_KEY = 'aido.settings.v1';
  const THEMES = ['light', 'dark', 'red', 'orange'];
  const THEME_LABEL = { light: 'Kırmızı-beyaz', dark: 'Siyah', red: 'Kırmızı', orange: 'Turuncu' };
  const DEFAULT_SETTINGS = { theme: 'light', autoplay: true, rememberTab: true, crossfade: false, volume: 1 };
  function readSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return Object.assign({}, DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
    } catch { return Object.assign({}, DEFAULT_SETTINGS); }
  }
  function writeSettings(patch) {
    const next = Object.assign(readSettings(), patch || {});
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* yok say */ }
    return next;
  }

  /* ---------------- biçimlendirme ---------------- */
  function fmtTime(s) {
    if (s == null || isNaN(s) || s < 0) return '0:00';
    s = Math.floor(s);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    return m + ':' + String(sec).padStart(2, '0');
  }
  function fmtSize(b) {
    if (!b) return '—';
    const kb = b / 1024;
    if (kb < 1024) return Math.max(1, Math.round(kb)) + ' KB';
    const mb = kb / 1024;
    return (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + ' MB';
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
  }
  const safeName = s => String(s || 'sarki').replace(/[\\/:*?"<>|\n\r\t]/g, '').trim().slice(0, 80) || 'sarki';

  let toastTimer;
  function toast(msg, ms) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2400);
  }

  /* ---------------- kalıcı depolama ----------------
     Tarayıcıya "yer temizleme" izni verilirse indirilenler uygulama kapansa da
     silinmez. İzin verilmezse dosyalar yine saklanır; yalnızca yer çok daralırsa
     tarayıcı temizleyebilir. */
  async function requestPersistence() {
    try {
      if (!navigator.storage || !navigator.storage.persist) return false;
      if (navigator.storage.persisted && await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch { return false; }
  }
  async function isPersisted() {
    try {
      return !!(navigator.storage && navigator.storage.persisted && await navigator.storage.persisted());
    } catch { return false; }
  }

  /* ---------------- köprü (yerel sunucu) ---------------- */
  /* Yerel köprü varsa arama/akış/indirme ondan yapılır; yoksa site çevrimdışı
     kitaplık olarak çalışmaya devam eder (hiçbir ekranda "hata" demez). */
  let bridgeProbe = null;
  async function bridgeAlive() {
    if (state.bridge !== null) return state.bridge;
    if (bridgeProbe) return bridgeProbe;
    bridgeProbe = (async () => {
      const bases = [];
      if (/^https?:/.test(location.origin) && location.port !== '8787') bases.push(location.origin);
      bases.push('http://127.0.0.1:8787');
      for (const b of bases) {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 1500);
          const r = await fetch(b + '/health', { signal: ctrl.signal, cache: 'no-store' });
          clearTimeout(t);
          if (r.ok) {
            const j = await r.json();
            if (j && j.ok && j.ytdlp) { state.bridge = b; return b; }
          }
        } catch { /* sıradaki */ }
      }
      state.bridge = false;
      return false;
    })();
    const out = await bridgeProbe;
    bridgeProbe = null;
    return out;
  }
  function resetBridge() { state.bridge = null; bridgeProbe = null; }

  function ytFetch(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 9000);
    return fetch(url, { signal: ctrl.signal })
      .then(r => {
        clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .catch(e => { clearTimeout(timer); throw e; });
  }

  /* ---------------- arama ---------------- */
  const INSTANCES = [
    { base: 'https://yt.chocolatemoo53.com', kind: 'invidious' },
    { base: 'https://inv.nadeko.net', kind: 'invidious' },
    { base: 'https://invidious.nerdvpn.de', kind: 'invidious' },
    { base: 'https://pipedapi.adminforge.de', kind: 'piped' },
  ];

  const normInv = j =>
    (Array.isArray(j) ? j : (j && j.items) || [])
      .filter(v => v && v.videoId)
      .map(v => ({
        id: v.videoId,
        title: v.title || 'Bilinmeyen',
        author: v.author || 'YouTube',
        dur: v.lengthSeconds ? fmtTime(v.lengthSeconds) : (v.lengthText || ''),
        thumb: 'https://i.ytimg.com/vi/' + v.videoId + '/mqdefault.jpg',
      }));

  const normPiped = j =>
    ((j && j.items) || [])
      .filter(v => v && typeof v.url === 'string' && v.url.indexOf('/watch?v=') === 0)
      .map(v => {
        const id = v.url.split('v=')[1];
        return {
          id,
          title: v.title || 'Bilinmeyen',
          author: v.uploaderName || 'YouTube',
          dur: v.duration ? fmtTime(v.duration) : '',
          thumb: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg',
        };
      });

  async function searchOne(inst, q) {
    if (inst.kind === 'local') {
      const j = await ytFetch(inst.base + '/search?q=' + encodeURIComponent(q), 20000);
      const items = (j && j.items) || [];
      if (!items.length) throw new Error('bos');
      return items;
    }
    if (inst.kind === 'invidious') {
      const url = inst.base + '/api/v1/search?q=' + encodeURIComponent(q) +
        '&type=video&fields=title,videoId,author,lengthSeconds';
      const j = await ytFetch(url, 7000);
      if (!j || j.error) throw new Error('bos');
      const out = normInv(j);
      if (!out.length) throw new Error('bos');
      return out;
    }
    const j = await ytFetch(inst.base + '/search?q=' + encodeURIComponent(q) + '&filter=videos', 7000);
    if (!j || j.error) throw new Error('bos');
    const out = normPiped(j);
    if (!out.length) throw new Error('bos');
    return out;
  }

  async function search(q) {
    const query = String(q || '').trim();
    if (!query) return [];
    /* 1) yerel köprü — hızlı ve güvenilir */
    const bridge = await bridgeAlive();
    if (bridge) {
      try { return await searchOne({ base: bridge, kind: 'local' }, query); }
      catch { resetBridge(); }
    }
    /* 2) herkese açık yedekler, ilk cevap kazanır */
    try { return await Promise.any(INSTANCES.map(i => searchOne(i, query))); }
    catch { return []; }
  }

  /* ---------------- akış çözme ---------------- */
  const resolveCache = {};
  async function resolveOne(inst, id) {
    if (inst.kind === 'local') {
      const j = await ytFetch(inst.base + '/stream?id=' + encodeURIComponent(id), 30000);
      if (!j || j.error || !j.audio) throw new Error('hata');
      return { audio: j.audio, mp4: j.mp4 || null, videoOnly: j.videoOnly || null };
    }
    if (inst.kind === 'invidious') {
      const j = await ytFetch(inst.base + '/api/v1/videos/' + id + '?fields=adaptiveFormats,formatStreams', 8000);
      if (!j || j.error) throw new Error('hata');
      const af = (j.adaptiveFormats || []).filter(x => x && x.url);
      const audios = af.filter(x => x.type && x.type.indexOf('audio') === 0);
      const bestAudio = audios.find(x => x.itag === 251) || audios.find(x => x.itag === 140) ||
        audios.find(x => x.itag === 139) || audios[0];
      const prog = (j.formatStreams || []).filter(x => x && x.url && x.mimeType && x.mimeType.indexOf('video/mp4') === 0);
      const mp4 = prog.find(x => x.itag === 22) || prog.find(x => x.itag === 18) || prog[0] || null;
      const vidOnly = af.filter(x => x.type && x.type.indexOf('video/mp4') === 0)[0] || null;
      if (!bestAudio) throw new Error('ses yok');
      return { audio: bestAudio, mp4, videoOnly: vidOnly };
    }
    const j = await ytFetch(inst.base + '/streams/' + id, 8000);
    if (!j || j.error) throw new Error('hata');
    const audios = (j.audioStreams || []).filter(x => x && x.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    const vids = (j.videoStreams || []).filter(x => x && x.url && x.mimeType && x.mimeType.indexOf('video/mp4') === 0);
    if (!audios[0]) throw new Error('ses yok');
    return { audio: audios[0], mp4: vids[0] || null, videoOnly: vids[0] || null };
  }

  async function ytResolve(id) {
    if (resolveCache[id]) return resolveCache[id];
    const bridge = await bridgeAlive();
    if (bridge) {
      try {
        const r = await resolveOne({ base: bridge, kind: 'local' }, id);
        resolveCache[id] = r;
        return r;
      } catch { resetBridge(); }
    }
    try {
      const r = await Promise.any(INSTANCES.map(i => resolveOne(i, id)));
      resolveCache[id] = r;
      return r;
    } catch { return null; }
  }

  /* ---------------- indirme ---------------- */
  async function fetchWithProgress(url, onProgress) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body || !res.body.getReader) return res.blob();
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (onProgress) onProgress(got, total);
    }
    const mime = res.headers.get('content-type') || 'application/octet-stream';
    return new Blob(chunks, { type: mime });
  }

  async function downloadFromLocal(id, kind, title) {
    const base = await bridgeAlive();
    if (!base) throw new Error('köprü yok');
    const url = base + '/download?id=' + encodeURIComponent(id) + '&kind=' + kind + '&title=' + encodeURIComponent(title);
    const blob = await fetchWithProgress(url);
    const ext = kind === 'mp4' ? 'mp4' : blob.type.includes('webm') ? 'webm' : 'm4a';
    const fixed = blob.type && blob.type !== 'application/octet-stream'
      ? blob
      : new Blob([blob], { type: kind === 'mp4' ? 'video/mp4' : 'audio/mp4' });
    return { blob: fixed, ext };
  }

  async function download(id, kind, title, author, btn, onProgress) {
    const label = kind === 'mp4' ? 'MP4' : 'MP3';
    const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    try {
      let blob = null;
      if (await bridgeAlive()) {
        blob = (await downloadFromLocal(id, kind, title)).blob;
      } else {
        if (onProgress) onProgress('Sunucu kapalı — yedek kaynak deneniyor…');
        const s = await ytResolve(id);
        if (!s) throw new Error('yerel sunucu kapalı ve yedek kaynak cevap vermedi');
        const fmt = kind === 'mp4' ? (s.mp4 || s.videoOnly) : s.audio;
        if (!fmt) throw new Error('bu video için ' + label + ' yok');
        blob = await fetchWithProgress(fmt.url, (got, total) => {
          if (onProgress) onProgress(label + ' indiriliyor… ' + (total ? Math.round((got / total) * 100) + '%' : fmtSize(got)));
        });
        if (!blob.type || blob.type === 'application/octet-stream') {
          blob = new Blob([blob], { type: kind === 'mp4' ? 'video/mp4' : 'audio/mp4' });
        }
      }
      await window.AidoLibrary.add({ title, sub: author, ytId: id, kind, blob, source: 'youtube' });
      return true;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old || label; }
    }
  }

  window.AidoCore = {
    $, state, toast, escapeHtml, safeName, fmtTime, fmtSize,
    readSettings, writeSettings, DEFAULT_SETTINGS, THEMES, THEME_LABEL,
    requestPersistence, isPersisted,
    bridgeAlive, resetBridge, ytFetch, search, ytResolve,
    fetchWithProgress, download, downloadFromLocal,
  };
})();
