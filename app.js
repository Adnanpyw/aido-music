/* AİDO — müzik oynatıcı.
   Keşfet: yerel yt-dlp köprüsü ya da public Invidious/Piped yedeği.
   İndirme: dosya IndexedDB'ye yazılır → çevrimdışı sekmesinde kalıcı olur.
   Oynatıcı: tek, sabit alt çubuk. Tek düğme: oynat/duraklat. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const audio = $('audio');
  const THEME_KEY = 'aido.theme';

  /* ---------------- tema ---------------- */
  function applyTheme(name) {
    const t = name === 'orange' ? 'orange' : 'red';
    document.documentElement.setAttribute('data-theme', t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch { /* yok say */ }
    if (window.AidoIcon) window.AidoIcon.applyBrand(t);
    const meta = $('themeColorMeta');
    if (meta) meta.setAttribute('content', t === 'orange' ? '#f97316' : '#e11d2e');
    return t;
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = applyTheme(cur === 'red' ? 'orange' : 'red');
    toast(next === 'orange' ? 'Turuncu tema' : 'Kırmızı tema');
  }

  /* ---------------- yardımcılar ---------------- */
  function fmtTime(s) {
    if (!s || isNaN(s) || s < 0) return '0:00';
    s = Math.floor(s);
    const m = Math.floor(s / 60);
    const sec = s % 60;
    const h = Math.floor(m / 60);
    if (h > 0) return h + ':' + String(m % 60).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
    return m + ':' + String(sec).padStart(2, '0');
  }
  function fmtSize(b) {
    if (!b) return '—';
    const kb = b / 1024;
    if (kb < 1024) return Math.max(1, Math.round(kb)) + ' KB';
    const mb = kb / 1024;
    return (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + ' MB';
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  let toastTimer;
  function toast(msg, ms) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2400);
  }
  const safeName = s => String(s || 'sarki').replace(/[\\/:*?"<>|\n\r\t]/g, '').trim().slice(0, 80) || 'sarki';

  /* ---------------- durum ---------------- */
  const state = {
    tab: 'discover',
    results: [],
    queue: [],       // oynatma sırası (kitaplıktaki key'ler)
    index: -1,
    playing: false,
    sort: 'custom',
    objectUrl: null,
    currentKey: null,
  };

  /* ---------------- çevrimdışı liste ---------------- */
  function items() {
    const all = window.AidoLibrary ? window.AidoLibrary.list() : [];
    if (state.sort === 'custom') return all;
    const copy = all.slice();
    if (state.sort === 'title') copy.sort((a, b) => a.title.localeCompare(b.title, 'tr'));
    if (state.sort === 'new') copy.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    if (state.sort === 'old') copy.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
    return copy;
  }

  function refreshOfflineCount() {
    const n = window.AidoLibrary ? window.AidoLibrary.list().length : 0;
    const pill = $('offlineCount');
    if (pill) pill.textContent = String(n);
  }

  function renderOffline() {
    const box = $('offlineList');
    const empty = $('offlineEmpty');
    if (!box) return;
    const q = ($('offlineInput') && $('offlineInput').value) || '';
    const all = items();
    const shown = q ? window.AidoLibrary.search(q) : all;
    box.innerHTML = '';
    if (!all.length) {
      empty.hidden = false;
      box.hidden = true;
      setStatus($('offlineStatus'), '0 şarkı');
      return;
    }
    empty.hidden = true;
    box.hidden = false;
    if (!shown.length) {
      box.innerHTML = '<div class="empty">Eşleşen şarkı yok.</div>';
      setStatus($('offlineStatus'), '0 / ' + all.length + ' şarkı');
      return;
    }
    setStatus($('offlineStatus'), shown.length + ' şarkı' + (q ? ' / ' + all.length : ''));
    shown.forEach(it => {
      const row = document.createElement('div');
      row.className = 'song' + (state.currentKey === it.key ? ' playing' : '');
      row.dataset.key = it.key;
      row.draggable = state.sort === 'custom' && !q;
      row.innerHTML =
        '<span class="drag" aria-hidden="true">⋮⋮</span>' +
        '<div class="art">' + (it.kind === 'mp4' ? '🎬' : '♪') + '</div>' +
        '<div class="meta"><div class="title">' + escapeHtml(it.title) + '</div>' +
        '<div class="sub">' + escapeHtml(it.kind === 'mp4' ? 'MP4' : 'MP3') + ' · ' + fmtSize(it.size) + (it.sub ? ' · ' + escapeHtml(it.sub) : '') + '</div></div>' +
        '<div class="row-actions">' +
        '<button class="iconbtn play-row" type="button" title="Oynat" aria-label="Oynat">▶</button>' +
        '<button class="iconbtn danger del-row" type="button" title="Sil" aria-label="Sil">🗑</button>' +
        '</div>';
      row.querySelector('.play-row').addEventListener('click', e => {
        e.stopPropagation();
        playKey(it.key);
      });
      row.querySelector('.del-row').addEventListener('click', async e => {
        e.stopPropagation();
        await deleteItem(it);
      });
      row.addEventListener('click', () => playKey(it.key));
      box.appendChild(row);
    });
    wireDrag(box);
  }

  function setStatus(el, text) {
    if (el) el.textContent = text;
  }

  async function deleteItem(it) {
    const ok = window.confirm('“' + it.title + '” silinsin mi?');
    if (!ok) return;
    if (state.currentKey === it.key) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      state.currentKey = null;
      state.playing = false;
      updatePlayBtn();
      $('mpTitle').textContent = 'Bir şarkı seç';
      $('mpSub').textContent = 'AİDO';
    }
    await window.AidoLibrary.remove(it.key);
    renderOffline();
    refreshOfflineCount();
    renderStorage();
    toast('Silindi');
  }

  async function renderStorage() {
    const el = $('storageInfo');
    if (!el) return;
    const u = await window.AidoLibrary.usage();
    if (!u.quota) {
      el.textContent = 'Dosyalar bu cihazda saklanır.';
      return;
    }
    el.textContent = 'Cihazda kullanılan: ' + fmtSize(u.used) + ' / ' + fmtSize(u.quota) + ' · dosyalar cihazından çıkmaz.';
  }

  /* ---------------- sürükle-bırak sıralama ---------------- */
  function wireDrag(box) {
    let dragKey = null;
    box.querySelectorAll('.song').forEach(row => {
      row.addEventListener('dragstart', e => {
        if (!row.draggable) return;
        dragKey = row.dataset.key;
        row.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', dragKey);
        }
      });
      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        box.querySelectorAll('.song').forEach(r => r.classList.remove('over'));
        dragKey = null;
      });
      row.addEventListener('dragover', e => {
        if (!dragKey || !row.draggable) return;
        e.preventDefault();
        row.classList.add('over');
      });
      row.addEventListener('dragleave', () => row.classList.remove('over'));
      row.addEventListener('drop', e => {
        e.preventDefault();
        row.classList.remove('over');
        if (!dragKey || dragKey === row.dataset.key) return;
        window.AidoLibrary.move(dragKey, row.dataset.key);
        renderOffline();
        refreshQueue();
      });
    });
    /* dokunmatik: sürükleme tutamacı ile yukarı/aşağı taşıma */
    box.querySelectorAll('.drag').forEach(handle => {
      const row = handle.closest('.song');
      handle.addEventListener('pointerdown', e => {
        if (state.sort !== 'custom') return;
        e.preventDefault();
        const startY = e.clientY;
        let moved = false;
        const onMove = ev => {
          const dy = ev.clientY - startY;
          if (Math.abs(dy) > 12) moved = true;
          const all = [...box.querySelectorAll('.song')];
          const i = all.indexOf(row);
          if (dy > 24 && all[i + 1]) {
            all[i + 1].after(row);
            row.dataset.movedTo = String(i + 1);
          } else if (dy < -24 && all[i - 1]) {
            all[i - 1].before(row);
            row.dataset.movedTo = String(i - 1);
          }
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          if (!moved) return;
          const order = [...box.querySelectorAll('.song')].map(r => r.dataset.key);
          const items = window.AidoLibrary.list();
          const map = new Map(items.map(x => [x.key, x]));
          const reordered = order.map(k => map.get(k)).filter(Boolean);
          window.AidoLibrary.saveList(reordered);
          renderOffline();
          refreshQueue();
          toast('Sıra kaydedildi');
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });
  }

  /* ---------------- oynatıcı ---------------- */
  function refreshQueue() {
    const items = window.AidoLibrary.list();
    state.queue = items.map(x => x.key);
    if (state.currentKey) {
      const i = state.queue.indexOf(state.currentKey);
      state.index = i;
    }
  }

  function updatePlayBtn() {
    const b = $('btnPlay');
    if (b) {
      b.textContent = state.playing ? '⏸' : '▶';
      b.setAttribute('aria-label', state.playing ? 'Duraklat' : 'Oynat');
    }
  }

  function setNowPlaying(it) {
    $('mpTitle').textContent = it ? it.title : 'Bir şarkı seç';
    $('mpSub').textContent = it ? (it.kind === 'mp4' ? 'MP4' : 'MP3') + (it.sub ? ' · ' + it.sub : '') : 'AİDO';
    const art = $('mpArt');
    if (art) art.innerHTML = '<span class="note">' + (it && it.kind === 'mp4' ? '🎬' : '♪') + '</span>';
  }

  async function playKey(key) {
    const it = window.AidoLibrary.list().find(x => x.key === key);
    if (!it) {
      toast('Şarkı bulunamadı');
      return;
    }
    refreshQueue();
    state.index = state.queue.indexOf(key);
    state.currentKey = key;
    setNowPlaying(it);
    renderOffline();
    const blob = await window.AidoLibrary.getBlob(key);
    if (!blob) {
      toast('Dosya cihazda bulunamadı — yeniden indir');
      return;
    }
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = URL.createObjectURL(blob);
    if (it.kind === 'mp4') {
      /* Video: ayrı <video> katmanında oynat (ses elementi videoyu göstermez). */
      state.playing = false;
      updatePlayBtn();
      openVideo(blob, it);
      return;
    }
    closeVideo();
    audio.src = state.objectUrl;
    audio.volume = 0.9;
    try {
      await audio.play();
      state.playing = true;
    } catch {
      state.playing = false;
      toast('Oynatma başlamadı — tekrar dokun');
    }
    updatePlayBtn();
  }

  /* ---------------- video katmanı ---------------- */
  let videoUrl = null;

  function openVideo(blob, it) {
    const layer = $('videoLayer');
    const video = $('video');
    if (!layer || !video) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl = URL.createObjectURL(blob);
    video.src = videoUrl;
    layer.hidden = false;
    const p = video.play();
    if (p && p.catch) p.catch(() => toast('Videoyu başlatmak için ▶ dokun'));
    if (it && it.title) video.setAttribute('aria-label', it.title);
  }

  function closeVideo() {
    const layer = $('videoLayer');
    const video = $('video');
    if (!layer || !video || layer.hidden) return;
    try { video.pause(); } catch { /* yok say */ }
    video.removeAttribute('src');
    video.load();
    layer.hidden = true;
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      videoUrl = null;
    }
  }

  function togglePlay() {
    if (!state.currentKey) {
      const first = window.AidoLibrary.list()[0];
      if (first) playKey(first.key);
      else toast('Önce bir şarkı indir ya da dosya ekle');
      return;
    }
    if (audio.paused) {
      audio.play().then(() => {
        state.playing = true;
        updatePlayBtn();
      }).catch(() => toast('Oynatma başlamadı'));
    } else {
      audio.pause();
      state.playing = false;
      updatePlayBtn();
    }
  }

  function nextTrack(auto) {
    refreshQueue();
    if (!state.queue.length) return;
    const i = state.index < 0 ? 0 : (state.index + 1) % state.queue.length;
    if (auto && state.index === state.queue.length - 1 && i === 0) {
      /* liste başına döndü: tekrar çalma yoksa dur */
      audio.pause();
      state.playing = false;
      updatePlayBtn();
      return;
    }
    playKey(state.queue[i]);
  }

  /* ---------------- indirme (asıl iş) ---------------- */
  async function saveBlob(blob, meta) {
    if (!blob || !blob.size) throw new Error('empty');
    await window.AidoLibrary.add({
      title: meta.title,
      sub: meta.sub,
      ytId: meta.ytId,
      kind: meta.kind,
      blob,
      mime: blob.type,
      source: meta.source || 'download',
    });
    renderOffline();
    refreshOfflineCount();
    renderStorage();
  }

  async function fetchWithProgress(url, onProgress) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body || !res.body.getReader) {
      const b = await res.blob();
      return b;
    }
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

  async function fetchBlob(url) {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.blob();
  }

  async function downloadFromLocal(id, kind, title) {
    /* Köprü hangi adreste ayaktaysa onu kullan (8787 ya da sayfanın kendi kökeni). */
    const bridge = await bridgeAlive();
    const base = bridge || 'http://127.0.0.1:8787';
    const url = base + '/download?id=' + encodeURIComponent(id) + '&kind=' + kind + '&title=' + encodeURIComponent(title);
    const blob = await fetchWithProgress(url);
    const ext = kind === 'mp4' ? 'mp4' : blob.type.includes('webm') ? 'webm' : 'm4a';
    const fixed = blob.type && blob.type !== 'application/octet-stream' ? blob : new Blob([blob], { type: kind === 'mp4' ? 'video/mp4' : 'audio/mp4' });
    return { blob: fixed, ext };
  }

  async function download(id, kind, title, author, btn) {
    const label = kind === 'mp4' ? 'MP4' : 'MP3';
    if (btn) {
      btn.disabled = true;
      btn.dataset.old = btn.textContent;
      btn.textContent = '…';
    }
    const status = $('searchStatus');
    const setProg = (got, total) => {
      if (!status) return;
      const pct = total ? Math.round((got / total) * 100) + '%' : fmtSize(got);
      status.textContent = label + ' indiriliyor… ' + pct;
    };
    try {
      let blob = null;
      /* 1) yerel köprü (yt-dlp): hızlı ve güvenilir. Ayakta mı diye önce bakılır,
         yoksa 4 sn'lik boş bekleyiş olmaz. */
      if (await bridgeAlive()) {
        const r = await downloadFromLocal(id, kind, title);
        blob = r.blob;
      } else {
        /* 2) kamuya açık akış yedeği */
        if (status) status.textContent = 'Sunucu kapalı — yedek kaynak deneniyor…';
        const s = await ytResolve(id);
        if (!s) throw new Error('yerel sunucu kapalı ve yedek kaynak cevap vermedi');
        const fmt = kind === 'mp4' ? s.mp4 || s.videoOnly : s.audio;
        if (!fmt) throw new Error('bu video için ' + label + ' yok');
        blob = await fetchWithProgress(fmt.url, setProg);
        if (!blob.type || blob.type === 'application/octet-stream') {
          blob = new Blob([blob], { type: kind === 'mp4' ? 'video/mp4' : 'audio/mp4' });
        }
      }
      await saveBlob(blob, { title, sub: author, ytId: id, kind, source: 'youtube' });
      if (status) status.textContent = '✓ Çevrimdışına eklendi: ' + title;
      toast('Çevrimdışına eklendi ✓');
      goTab('offline');
    } catch (e) {
      const msg = String(e && e.message || e);
      if (status) status.textContent = 'İndirilemedi: ' + msg;
      toast('İndirilemedi: ' + msg);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = btn.dataset.old || label;
      }
    }
  }

  /* ---------------- arama ---------------- */
  const INSTANCES = [
    { base: 'http://127.0.0.1:8787', kind: 'local' },
    { base: '', kind: 'local' },
    /* Kamuya açık yedekler: çoğu CORS/403 veriyor ya da kapanmış.
       Yalnızca yerel köprü yokken denenir; gecikmeyi artırmasın diye 4 sn sınırlı. */
    { base: 'https://yt.chocolatemoo53.com', kind: 'invidious', backup: true },
    { base: 'https://inv.nadeko.net', kind: 'invidious', backup: true },
    { base: 'https://invidious.nerdvpn.de', kind: 'invidious', backup: true },
    { base: 'https://pipedapi.adminforge.de', kind: 'piped', backup: true },
  ];

  /* Yerel köprü (server/server.js) ayakta mı? Cevap 1 sn içinde gelmezse
     yedeklere hiç gidilmez: eskiden 7 ayrı istek paralel atıldığı için
     "delay çok fazla" oluyordu. */
  let bridgeUp = null;
  async function bridgeAlive() {
    if (bridgeUp !== null) return bridgeUp;
    const bases = ['http://127.0.0.1:8787'];
    if (/^https?:/.test(location.origin) && location.port !== '8787') bases.push(location.origin);
    for (const b of bases) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 1200);
        const r = await fetch(b + '/health', { signal: ctrl.signal });
        clearTimeout(t);
        if (r.ok) {
          const j = await r.json();
          if (j && j.ok && j.ytdlp) {
            bridgeUp = b;
            return b;
          }
        }
      } catch { /* sıradaki */ }
    }
    bridgeUp = false;
    return false;
  }

  function ytFetch(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 9000);
    return fetch(url, { signal: ctrl.signal })
      .then(r => {
        clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .catch(e => {
        clearTimeout(timer);
        throw e;
      });
  }

  const normInv = j =>
    /* Invidious aramada ya `{items:[…]}` ya da doğrudan dizi döner;
       lengthSeconds bazen yok, `lengthText` ("4:20") olur. */
    (Array.isArray(j) ? j : j.items || [])
      .filter(v => v.videoId)
      .map(v => ({
        id: v.videoId,
        title: v.title || 'Bilinmeyen',
        author: v.author || 'YouTube',
        dur: v.lengthSeconds ? fmtTime(v.lengthSeconds) : (v.lengthText || ''),
        thumb: 'https://i.ytimg.com/vi/' + v.videoId + '/mqdefault.jpg',
      }));

  const normPiped = j =>
    (j.items || [])
      .filter(v => v.url && v.url.indexOf('/watch?v=') === 0)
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
      const base = inst.base || location.origin;
      if (!/^https?:/.test(base)) throw new Error('yok');
      const j = await ytFetch(base + '/search?q=' + encodeURIComponent(q), 20000);
      const items = (j && j.items) || [];
      if (!items.length) throw new Error('bos');
      return items;
    }
    const url = inst.kind === 'invidious'
      ? inst.base + '/api/v1/search?q=' + encodeURIComponent(q) + '&type=video&fields=title,videoId,author,lengthSeconds'
      : inst.base + '/search?q=' + encodeURIComponent(q) + '&filter=videos&region=TR';
    const j = await ytFetch(url, inst.backup ? 4000 : 20000);
    if (!j || j.error) throw new Error('bos');
    const out = inst.kind === 'invidious' ? normInv(j) : normPiped(j);
    if (!out.length) throw new Error('bos');
    return out;
  }

  async function search(q) {
    /* Önce yerel köprü; varsa yedeklere hiç gidilmez (hız).
       Yoksa yedekler paralel denenir, ilk cevap kazanır. */
    const bridge = await bridgeAlive();
    if (bridge) {
      const inst = { base: bridge, kind: 'local' };
      try {
        return await searchOne(inst, q);
      } catch { /* yedeklere düş */ }
    }
    const yedek = INSTANCES.filter(i => i.backup);
    try {
      return await Promise.any(yedek.map(inst => searchOne(inst, q)));
    } catch {
      return null;
    }
  }

  const resolveCache = {};
  async function resolveOne(inst, id) {
    if (inst.kind === 'local') {
      const base = inst.base || location.origin;
      if (!/^https?:/.test(base)) throw new Error('yok');
      const j = await ytFetch(base + '/stream?id=' + encodeURIComponent(id), 25000);
      if (!j || j.error || !j.audio) throw new Error('hata');
      return { audio: j.audio, mp4: j.mp4 || null, videoOnly: j.videoOnly || null };
    }
    if (inst.kind === 'invidious') {
      const j = await ytFetch(inst.base + '/api/v1/videos/' + id + '?fields=adaptiveFormats,formatStreams', 4000);
      if (!j || j.error) throw new Error('hata');
      const af = (j.adaptiveFormats || []).filter(x => x.url);
      const audios = af.filter(x => x.type && x.type.indexOf('audio') === 0);
      const bestAudio = audios.find(x => x.itag === 251) || audios.find(x => x.itag === 140) || audios.find(x => x.itag === 139) || audios[0];
      const prog = (j.formatStreams || []).filter(x => x.url && x.mimeType && x.mimeType.indexOf('video/mp4') === 0);
      const mp4 = prog.find(x => x.itag === 22) || prog.find(x => x.itag === 18) || prog[0] || null;
      const vidOnly = af.filter(x => x.type && x.type.indexOf('video/mp4') === 0)[0] || null;
      if (!bestAudio) throw new Error('ses yok');
      return { audio: bestAudio, mp4, videoOnly: vidOnly };
    }
    const j = await ytFetch(inst.base + '/streams/' + id, 4000);
    if (!j || j.error) throw new Error('hata');
    const audios = (j.audioStreams || []).filter(x => x.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    const vids = (j.videoStreams || []).filter(x => x.url && x.mimeType && x.mimeType.indexOf('video/mp4') === 0);
    if (!audios[0]) throw new Error('ses yok');
    return { audio: audios[0], mp4: vids[0] || null, videoOnly: vids[0] || null };
  }

  async function ytResolve(id) {
    if (resolveCache[id]) return resolveCache[id];
    /* Yerel köprü varsa yalnız o kullanılır: 3 sn'de cevap veriyor.
       Yoksa kamuya açık yedekler 2 tur denenir (çoğu zaman bulamaz → "failed"). */
    const bridge = await bridgeAlive();
    if (bridge) {
      try {
        const r = await resolveOne({ base: bridge, kind: 'local' }, id);
        resolveCache[id] = r;
        return r;
      } catch { /* yedeklere düş */ }
    }
    const yedek = INSTANCES.filter(i => i.backup);
    for (let round = 0; round < 2; round++) {
      try {
        const r = await Promise.any(yedek.map(i => resolveOne(i, id)));
        resolveCache[id] = r;
        return r;
      } catch {
        await new Promise(r => setTimeout(r, 600));
      }
    }
    return null;
  }

  function renderResults() {
    const box = $('searchResults');
    if (!box) return;
    box.innerHTML = '';
    if (!state.results.length) {
      $('searchHint').hidden = false;
      return;
    }
    $('searchHint').hidden = true;
    state.results.forEach(r => {
      const row = document.createElement('div');
      row.className = 'song result';
      row.innerHTML =
        '<div class="art thumb"><img src="' + escapeHtml(r.thumb) + '" alt="" loading="lazy" onerror="this.remove()"></div>' +
        '<div class="meta"><div class="title">' + escapeHtml(r.title) + '</div>' +
        '<div class="sub">' + escapeHtml(r.author) + (r.dur ? ' · ' + escapeHtml(r.dur) : '') + '</div></div>' +
        '<div class="row-actions">' +
        '<button class="dlbtn mp3" type="button">MP3</button>' +
        '<button class="dlbtn mp4" type="button">MP4</button>' +
        '<button class="iconbtn play-row" type="button" title="Oynat" aria-label="Oynat">▶</button>' +
        '</div>';
      const mp3 = row.querySelector('.mp3');
      const mp4 = row.querySelector('.mp4');
      const play = row.querySelector('.play-row');
      mp3.addEventListener('click', () => download(r.id, 'audio', r.title, r.author, mp3));
      mp4.addEventListener('click', () => download(r.id, 'mp4', r.title, r.author, mp4));
      play.addEventListener('click', async () => {
        play.disabled = true;
        play.textContent = '…';
        try {
          const s = await ytResolve(r.id);
          if (!s || !s.audio) throw new Error('akış yok');
          closeVideo();
          if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
          state.objectUrl = null;
          /* Ses akışında CORS engeli olabilir: doğrudan bağla, olmazsa indir-oynat'a düş. */
          audio.src = s.audio.url;
          audio.crossOrigin = 'anonymous';
          state.playing = true;
          state.currentKey = null;
          state.index = -1;
          updatePlayBtn();
          $('mpTitle').textContent = r.title;
          $('mpSub').textContent = r.author + ' · akış';
          $('mpArt').innerHTML = '<span class="note">♪</span>';
          try {
            await audio.play();
          } catch {
            /* Akış tarayıcıda açılmadı → indirip yerelden çal (asla "failed" demez). */
            audio.crossOrigin = null;
            $('mpSub').textContent = r.author + ' · indirilip oynatılıyor';
            const blob = await fetchBlob(s.audio.url);
            if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
            state.objectUrl = URL.createObjectURL(blob);
            audio.src = state.objectUrl;
            await audio.play();
            $('mpSub').textContent = r.author + ' · akış';
          }
        } catch (e) {
          state.playing = false;
          updatePlayBtn();
          toast('Oynatılamadı: ' + (e.message || e));
        } finally {
          play.disabled = false;
          play.textContent = '▶';
        }
      });
      box.appendChild(row);
    });
  }

  /* ---------------- sekmeler ---------------- */
  function goTab(name) {
    state.tab = name;
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    if (name === 'offline') {
      renderOffline();
      renderStorage();
    }
  }

  /* ---------------- hesap ---------------- */
  function accountBodyHtml() {
    const me = window.AidoAuth.current();
    if (me) {
      const n = window.AidoLibrary.list().length;
      return (
        '<h2>Merhaba, ' + escapeHtml(me.name) + '</h2>' +
        '<p class="sheet-sub">@' + escapeHtml(me.u) + ' · ' + n + ' çevrimdışı şarkı</p>' +
        '<button class="wide" id="accLogout" type="button">Çıkış yap</button>'
      );
    }
    return (
      '<h2>Hesap</h2>' +
      '<p class="sheet-sub">Çevrimdışı indirmelerin ve sıran her cihazda hesabına bağlı kalsın.</p>' +
      '<form id="authForm" autocomplete="on">' +
      '<label>Kullanıcı adı<input name="username" type="text" autocapitalize="none" autocomplete="username" required minlength="3" maxlength="20" placeholder="ör. adnan"></label>' +
      '<label>Parola<input name="password" type="password" autocomplete="current-password" required minlength="6" placeholder="en az 6 karakter"></label>' +
      '<div class="auth-actions">' +
      '<button class="primary" type="submit" data-mode="login">Giriş yap</button>' +
      '<button class="ghost" type="button" id="accSignup">Hesap oluştur</button>' +
      '</div>' +
      '<p class="err" id="authErr"></p>' +
      '<p class="tiny">Parolan bu cihazda PBKDF2 ile özetlenir, düz metin saklanmaz.</p>' +
      '</form>'
    );
  }

  function openAccount() {
    const sheet = $('accountSheet');
    $('accountBody').innerHTML = accountBodyHtml();
    sheet.hidden = false;
    wireAccount();
  }
  function closeAccount() {
    $('accountSheet').hidden = true;
  }

  function wireAccount() {
    const me = window.AidoAuth.current();
    const logout = $('accLogout');
    if (logout) {
      logout.addEventListener('click', () => {
        window.AidoAuth.logout();
        state.currentKey = null;
        audio.pause();
        audio.removeAttribute('src');
        state.playing = false;
        updatePlayBtn();
        closeAccount();
        updateAvatar();
        renderOffline();
        refreshOfflineCount();
        toast('Çıkış yapıldı');
      });
      return;
    }
    const form = $('authForm');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('authErr');
      err.textContent = '';
      const fd = new FormData(form);
      try {
        const u = await window.AidoAuth.login(fd.get('username'), fd.get('password'));
        const moved = window.AidoAuth.adoptGuestLibrary();
        closeAccount();
        renderOffline();
        refreshOfflineCount();
        toast('Hoş geldin, ' + u.name + (moved ? ' · ' + moved + ' indirme taşındı' : ''));
      } catch (ex) {
        err.textContent = authMessage(ex.message);
      }
    });
    const signup = $('accSignup');
    if (signup) {
      signup.addEventListener('click', async () => {
        const form2 = $('authForm');
        const fd = new FormData(form2);
        const err = $('authErr');
        err.textContent = '';
        try {
          const u = await window.AidoAuth.signup({ username: fd.get('username'), password: fd.get('password') });
          const moved = window.AidoAuth.adoptGuestLibrary();
          closeAccount();
          updateAvatar();
          renderOffline();
          refreshOfflineCount();
          toast('Hesap açıldı: ' + u.name + (moved ? ' · ' + moved + ' indirme taşındı' : ''));
        } catch (ex) {
          err.textContent = authMessage(ex.message);
        }
      });
    }
  }

  function authMessage(code) {
    const map = {
      'auth.err.user': 'Kullanıcı adı 3–20 karakter, harf/rakam/_/. olmalı.',
      'auth.err.pw': 'Parola en az 6 karakter olmalı.',
      'auth.err.taken': 'Bu kullanıcı adı alınmış.',
      'auth.err.credentials': 'Kullanıcı adı veya parola hatalı.',
      'auth.err.secure': 'Bu tarayıcıda güvenli özet (Web Crypto) yok. Yerel sunucudan (http://127.0.0.1:8787) aç.',
      'auth.err.storage': 'Cihaz depolaması dolu.',
    };
    return map[code] || 'Bir şeyler ters gitti.';
  }

  /* ---------------- bağlama ---------------- */
  function bind() {
    const theme = (() => {
      try {
        return localStorage.getItem(THEME_KEY) || 'red';
      } catch {
        return 'red';
      }
    })();
    applyTheme(theme);

    $('btnTheme').addEventListener('click', toggleTheme);
    const vClose = $('videoClose');
    if (vClose) vClose.addEventListener('click', closeVideo);
    const vLayer = $('videoLayer');
    if (vLayer) vLayer.addEventListener('click', e => { if (e.target === vLayer) closeVideo(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeVideo(); });
    $('btnPlay').addEventListener('click', togglePlay);
    $('btnAccount').addEventListener('click', openAccount);
    $('accountClose').addEventListener('click', closeAccount);
    $('accountSheet').addEventListener('click', e => {
      if (e.target === $('accountSheet')) closeAccount();
    });

    document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => goTab(t.dataset.tab)));

    $('searchForm').addEventListener('submit', async e => {
      e.preventDefault();
      const q = $('searchInput').value.trim();
      if (!q) return;
      const st = $('searchStatus');
      st.textContent = '“' + q + '” aranıyor…';
      $('searchResults').innerHTML = '';
      const res = await search(q);
      if (!res) {
        st.textContent = 'Sonuç yok ya da kaynaklar meşgul. Yerel köprü için: node server/server.js';
        $('searchHint').hidden = false;
        return;
      }
      state.results = res;
      st.textContent = res.length + ' sonuç';
      renderResults();
    });

    document.querySelectorAll('.chip').forEach(c =>
      c.addEventListener('click', () => {
        if (!c.closest('#chips')) return;
        $('searchInput').value = c.textContent.trim();
        $('searchForm').dispatchEvent(new Event('submit', { cancelable: true }));
      }),
    );

    $('offlineInput').addEventListener('input', renderOffline);
    $('offlineClear').addEventListener('click', () => {
      $('offlineInput').value = '';
      renderOffline();
    });
    $('btnSort').addEventListener('click', () => {
      const order = ['custom', 'title', 'new', 'old'];
      const label = { custom: 'özel', title: 'A-Z', new: 'yeni', old: 'eski' };
      state.sort = order[(order.indexOf(state.sort) + 1) % order.length];
      $('btnSort').textContent = 'Sırala: ' + label[state.sort];
      renderOffline();
    });

    $('btnAddFile').addEventListener('click', () => $('fileInput').click());
    $('fileInput').addEventListener('change', async e => {
      const files = [...(e.target.files || [])];
      let ok = 0;
      for (const f of files) {
        if (!/^(audio|video)\//.test(f.type) && !/\.(mp3|mp4|m4a|webm|ogg|wav)$/i.test(f.name)) continue;
        try {
          await saveBlob(f, {
            title: f.name.replace(/\.[^.]+$/, ''),
            sub: 'dosya',
            kind: /^video\//.test(f.type) || /\.mp4$/i.test(f.name) ? 'mp4' : 'audio',
            source: 'file',
          });
          ok++;
        } catch (err) {
          toast('Eklenemedi: ' + f.name);
        }
      }
      e.target.value = '';
      if (ok) {
        toast(ok + ' dosya çevrimdışına eklendi');
        goTab('offline');
      }
    });

    audio.addEventListener('timeupdate', () => {
      const dur = audio.duration || 0;
      const cur = audio.currentTime || 0;
      $('tCur').textContent = fmtTime(cur);
      $('tDur').textContent = fmtTime(dur);
      const pct = dur ? (cur / dur) * 1000 : 0;
      $('seek').value = String(Math.round(pct));
      $('mpBar').style.width = (dur ? (cur / dur) * 100 : 0) + '%';
    });
    audio.addEventListener('loadedmetadata', () => {
      $('tDur').textContent = fmtTime(audio.duration);
    });
    audio.addEventListener('play', () => {
      state.playing = true;
      updatePlayBtn();
    });
    audio.addEventListener('pause', () => {
      state.playing = false;
      updatePlayBtn();
    });
    audio.addEventListener('ended', () => nextTrack(true));
    $('seek').addEventListener('input', () => {
      if (!audio.duration) return;
      audio.currentTime = (Number($('seek').value) / 1000) * audio.duration;
    });

    /* PWA kurulum */
    let deferred = null;
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferred = e;
      $('btnInstall').hidden = false;
    });
    $('btnInstall').addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      $('btnInstall').hidden = true;
    });

    window.addEventListener('keydown', e => {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  }

  /* ---------------- açılış ---------------- */
  async function boot() {
    bind();
    goTab('discover');
    updatePlayBtn();
    setNowPlaying(null);
    renderOffline();
    refreshOfflineCount();
    renderStorage();
    updateAvatar();
  }

  function updateAvatar() {
    const me = window.AidoAuth ? window.AidoAuth.current() : null;
    const av = $('btnAccount');
    if (av) av.textContent = me ? me.name.slice(0, 1).toUpperCase() : "?";
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
