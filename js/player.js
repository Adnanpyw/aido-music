/* AİDO — oynatıcı: kitaplıktan çalma, sıra, sonraki/önceki, karıştır, tekrar.
   Tek <audio>; MP4 dosyaları video katmanında açılır. */
(() => {
  'use strict';

  const C = window.AidoCore;
  const { $, state, toast, fmtTime } = C;
  const audio = $('audio');

  let videoUrl = null;
  const repeatModes = ['off', 'all', 'one'];
  let repeatMode = 'off';
  let shuffle = false;

  /* ---------------- sıra ---------------- */
  function setQueue(keys, startKey) {
    state.queue = Array.isArray(keys) ? keys.slice() : [];
    if (shuffle) {
      for (let i = state.queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = state.queue[i];
        state.queue[i] = state.queue[j];
        state.queue[j] = t;
      }
    }
    state.index = startKey ? state.queue.indexOf(startKey) : -1;
  }

  function refreshQueue() {
    const all = window.AidoLibrary.list().map(x => x.key);
    state.queue = all;
    if (state.currentKey) state.index = state.queue.indexOf(state.currentKey);
  }

  /* ---------------- düğme ---------------- */
  function updatePlayBtn() {
    const b = $('btnPlay');
    if (!b) return;
    b.textContent = state.playing ? '⏸' : '▶';
    b.setAttribute('aria-label', state.playing ? 'Duraklat' : 'Oynat');
    const bar = $('nowbar');
    if (bar) bar.classList.toggle('playing', !!state.playing);
  }

  function updateShuffleRepeat() {
    const sh = $('btnShuffle');
    const rp = $('btnRepeat');
    if (sh) sh.classList.toggle('on', shuffle);
    if (rp) {
      rp.classList.toggle('on', repeatMode !== 'off');
      rp.textContent = repeatMode === 'one' ? '🔂' : '🔁';
      rp.title = repeatMode === 'one' ? 'Tek şarkı tekrarı' : repeatMode === 'all' ? 'Tümünü tekrarla' : 'Tekrar kapalı';
    }
  }

  function toggleShuffle() {
    shuffle = !shuffle;
    updateShuffleRepeat();
    toast(shuffle ? 'Karıştırma açık' : 'Karıştırma kapalı');
  }

  function cycleRepeat() {
    repeatMode = repeatModes[(repeatModes.indexOf(repeatMode) + 1) % repeatModes.length];
    updateShuffleRepeat();
    toast(repeatMode === 'one' ? 'Tek şarkı tekrarı' : repeatMode === 'all' ? 'Tümünü tekrarla' : 'Tekrar kapalı');
  }

  /* ---------------- şimdi çalıyor ---------------- */
  function setNowPlaying(it) {
    const title = $('mpTitle');
    const sub = $('mpSub');
    const art = $('mpArt');
    if (title) title.textContent = it ? it.title : 'Bir şarkı seç';
    if (sub) {
      sub.textContent = it
        ? (it.kind === 'mp4' ? 'MP4' : 'MP3') + (it.sub ? ' · ' + it.sub : '')
        : 'AİDO';
    }
    if (art) {
      art.innerHTML = it && it.thumb
        ? '<img src="' + C.escapeHtml(it.thumb) + '" alt="" onerror="this.remove()">'
        : '<span class="note">' + (it && it.kind === 'mp4' ? '🎬' : '♪') + '</span>';
    }
    const fav = $('btnFav');
    if (fav) fav.classList.toggle('on', !!it && window.AidoLists.isFavorite(it.key));
    if (it) window.AidoLists.rememberLast({ key: it.key, title: it.title, sub: it.sub, at: Date.now() });
  }

  /* ---------------- video katmanı ---------------- */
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
    if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = null; }
  }

  /* ---------------- çalma ---------------- */
  async function playKey(key, opts) {
    const it = window.AidoLibrary.list().find(x => x.key === key);
    if (!it) { toast('Şarkı bulunamadı'); return; }
    if (!opts || !opts.keepQueue) refreshQueue();
    state.index = state.queue.indexOf(key);
    state.currentKey = key;
    state.currentItem = it;
    setNowPlaying(it);
    if (window.AidoViews) window.AidoViews.refreshPlayingMarks();

    const blob = await window.AidoLibrary.getBlob(key);
    if (!blob) { toast('Dosya cihazda bulunamadı — yeniden indir'); return; }

    if (it.kind === 'mp4') {
      state.playing = false;
      updatePlayBtn();
      openVideo(blob, it);
      window.AidoLists.bump(key);
      return;
    }
    closeVideo();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = URL.createObjectURL(blob);
    audio.src = state.objectUrl;
    audio.volume = C.readSettings().volume != null ? C.readSettings().volume : 1;
    try {
      await audio.play();
      state.playing = true;
      window.AidoLists.bump(key);
    } catch {
      state.playing = false;
      toast('Oynatma başlamadı — tekrar dokun');
    }
    updatePlayBtn();
  }

  function togglePlay() {
    if (!state.currentKey) {
      const first = window.AidoLibrary.list()[0];
      if (first) playKey(first.key);
      else toast('Önce bir şarkı indir ya da dosya ekle');
      return;
    }
    if (audio.paused) {
      audio.play().then(() => { state.playing = true; updatePlayBtn(); })
        .catch(() => toast('Oynatma başlamadı'));
    } else {
      audio.pause();
      state.playing = false;
      updatePlayBtn();
    }
  }

  function next(auto) {
    if (!state.queue.length) { refreshQueue(); }
    if (!state.queue.length) return;
    if (repeatMode === 'one' && auto) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }
    const i = state.index < 0 ? 0 : (state.index + 1) % state.queue.length;
    if (auto && repeatMode === 'off' && state.index === state.queue.length - 1 && i === 0) {
      audio.pause();
      state.playing = false;
      updatePlayBtn();
      return;
    }
    playKey(state.queue[i], { keepQueue: true });
  }

  function prev() {
    if (!state.queue.length) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const i = state.index <= 0 ? state.queue.length - 1 : state.index - 1;
    playKey(state.queue[i], { keepQueue: true });
  }

  /* ---------------- bağlama ---------------- */
  function bindPlayer() {
    const b = $('btnPlay');
    if (b) b.addEventListener('click', togglePlay);
    const nx = $('btnNext');
    if (nx) nx.addEventListener('click', () => next(false));
    const pv = $('btnPrev');
    if (pv) pv.addEventListener('click', prev);
    const sh = $('btnShuffle');
    if (sh) sh.addEventListener('click', toggleShuffle);
    const rp = $('btnRepeat');
    if (rp) rp.addEventListener('click', cycleRepeat);

    const fav = $('btnFav');
    if (fav) fav.addEventListener('click', () => {
      if (!state.currentKey) return;
      const added = window.AidoLists.toggleFavorite(state.currentKey);
      fav.classList.toggle('on', added);
      toast(added ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
      if (window.AidoViews) window.AidoViews.render();
    });

    const vClose = $('videoClose');
    if (vClose) vClose.addEventListener('click', closeVideo);
    const vLayer = $('videoLayer');
    if (vLayer) vLayer.addEventListener('click', e => { if (e.target === vLayer) closeVideo(); });

    /* ekolayzer: ses ilk çalınca grafiği kur, her çalmada devam ettir */
    audio.addEventListener('play', () => {
      if (window.AidoAudioFx) {
        window.AidoAudioFx.wire();
        window.AidoAudioFx.resume();
        window.AidoAudioFx.apply();
      }
    });

    audio.addEventListener('timeupdate', () => {
      const dur = audio.duration || 0;
      const cur = audio.currentTime || 0;
      const tCur = $('tCur');
      const tDur = $('tDur');
      if (tCur) tCur.textContent = fmtTime(cur);
      if (tDur) tDur.textContent = fmtTime(dur);
      const seek = $('seek');
      if (seek) seek.value = String(dur ? Math.round((cur / dur) * 1000) : 0);
      const bar = $('mpBar');
      if (bar) bar.style.width = (dur ? (cur / dur) * 100 : 0) + '%';
    });
    audio.addEventListener('loadedmetadata', () => {
      const tDur = $('tDur');
      if (tDur) tDur.textContent = fmtTime(audio.duration);
    });
    audio.addEventListener('play', () => { state.playing = true; updatePlayBtn(); });
    audio.addEventListener('pause', () => { state.playing = false; updatePlayBtn(); });
    audio.addEventListener('ended', () => next(true));

    const seek = $('seek');
    if (seek) seek.addEventListener('input', () => {
      if (!audio.duration) return;
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
    });

    document.addEventListener('keydown', e => {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
      else if (e.code === 'ArrowRight' && e.shiftKey) next(false);
      else if (e.code === 'ArrowLeft' && e.shiftKey) prev();
      else if (e.code === 'Escape') closeVideo();
      else if (e.key === 'f' || e.key === 'F') {
        if (!state.currentKey) return;
        const added = window.AidoLists.toggleFavorite(state.currentKey);
        const f = $('btnFav');
        if (f) f.classList.toggle('on', added);
        toast(added ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
      }
    });

    /* medya oturumu (kilit ekranı / kulaklık düğmeleri) */
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => togglePlay());
        navigator.mediaSession.setActionHandler('pause', () => togglePlay());
        navigator.mediaSession.setActionHandler('nexttrack', () => next(false));
        navigator.mediaSession.setActionHandler('previoustrack', prev);
      } catch { /* desteklemiyor */ }
    }
  }

  function updateMediaSession(it) {
    if (!('mediaSession' in navigator) || !it) return;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: it.title || 'AİDO',
        artist: it.sub || 'AİDO',
        album: 'AİDO',
      });
    } catch { /* yok say */ }
  }

  window.AidoPlayer = {
    playKey, togglePlay, next, prev, setNowPlaying, updatePlayBtn,
    setQueue, refreshQueue, bindPlayer, closeVideo, updateShuffleRepeat, updateMediaSession,
    get repeatMode() { return repeatMode; },
    get shuffle() { return shuffle; },
  };
})();
