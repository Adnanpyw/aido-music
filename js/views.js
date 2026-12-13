/* AİDO — ekranlar: VİDEOLARIM · MYT · MÜZİKLERİM · LİSTELERİM
   Dört sekme, arama, kişisel listeler, indirme düğmeleri (🎬 İndir / ♫ İndir / ▶). */
(() => {
  'use strict';

  const C = window.AidoCore;
  const { $, state, escapeHtml, fmtTime, fmtSize } = C;

  const TABS = ['search', 'music', 'lists'];
  const TAB_LABEL = { search: 'Ara', music: 'MÜZİKLERİM', lists: 'LİSTELERİM' };

  /* ---------------- yardımcı ---------------- */
  const lib = () => (window.AidoLibrary ? window.AidoLibrary.list() : []);

  function byKey(key) {
    return lib().find(x => x.key === key) || null;
  }

  /* MÜZİKLERİM: ses + video tek listede (video olanlar 🎬 ile) */
  function itemsForTab(tab) {
    return lib();
  }

  function filtered(tab) {
    /* MÜZİKLERİM ve LİSTELERİM kendi süzgecini kullanır: arama kutusu bu
       sekmeleri etkilemez (arama ayrı bir ekrandır). */
    const q = tab === 'music' ? '' : (state.listFilter || '').toLocaleLowerCase('tr').trim();
    let out = itemsForTab(tab);
    if (tab === 'lists') {
      out = listKeysView();
    }
    if (q) out = out.filter(x => ((x.title || '') + ' ' + (x.sub || '')).toLocaleLowerCase('tr').includes(q));
    return out;
  }

  /* LİSTELERİM sekmesi: seçili listeye göre şarkılar */
  function listKeysView() {
    if (!state.activeList) return [];
    if (state.activeList === 'favorites') return window.AidoLists.favorites().map(byKey).filter(Boolean);
    if (state.activeList === 'most') return window.AidoLists.mostListened().map(byKey).filter(Boolean);
    const l = window.AidoLists.get(state.activeList);
    return l ? (l.keys || []).map(byKey).filter(Boolean) : [];
  }

  /* ---------------- üst çubuk ---------------- */
  /* Üst çubuk: başlık hep AİDO; alt yazı yalnız liste içindeyken görünür.
     Arama alanı yalnız "Ara" sekmesinde açılır. */
  function renderTopBar() {
    const title = $('appTitle');
    const sub = $('appSub');
    if (title) title.textContent = 'AİDO';
    if (sub) {
      const label = state.tab === 'lists' && state.activeList ? listTitle(state.activeList) : '';
      sub.textContent = label;
      sub.hidden = !label;
    }
    document.querySelectorAll('.tabbar .tabbtn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === state.tab);
    });
    const row = $('searchForm');
    if (row) row.hidden = state.tab !== 'search';
    const s = $('globalSearch');
    if (s && s.value !== (state.searchQ || '')) s.value = state.searchQ || '';
    const clr = $('searchClear');
    if (clr) clr.hidden = !state.searchQ;
  }

  function listTitle(id) {
    if (id === 'favorites') return 'Favoriler';
    if (id === 'most') return 'En Çok Dinlenenler';
    const l = window.AidoLists.get(id);
    return l ? l.name : 'Liste';
  }

  /* ---------------- şarkı satırı ---------------- */
  function songRow(it, opts) {
    const o = opts || {};
    const row = document.createElement('div');
    row.className = 'song' + (state.currentKey === it.key ? ' playing' : '');
    row.dataset.key = it.key;
    const fav = window.AidoLists.isFavorite(it.key);
    const plays = window.AidoLists.countOf(it.key);
    const art = it.thumb
      ? '<img src="' + escapeHtml(it.thumb) + '" alt="" loading="lazy" onerror="this.remove()">'
      : (it.kind === 'mp4' ? '🎬' : '♪');
    row.innerHTML =
      '<div class="art">' + art + '</div>' +
      '<div class="meta">' +
        '<div class="title">' + escapeHtml(it.title) + '</div>' +
        '<div class="sub">' + escapeHtml(it.sub || (it.kind === 'mp4' ? 'MP4' : 'MP3')) +
          (plays ? ' · ' + plays + ' dinleme' : '') +
          (it.size ? ' · ' + fmtSize(it.size) : '') +
        '</div>' +
      '</div>' +
      '<div class="row-actions">' +
        '<button class="iconbtn fav' + (fav ? ' on' : '') + '" type="button" title="Favori" aria-label="Favori">' + (fav ? '❤' : '♡') + '</button>' +
        (o.listId ? '<button class="iconbtn del-row" type="button" title="Listeden çıkar" aria-label="Listeden çıkar">−</button>'
                  : '<button class="iconbtn del-row" type="button" title="Sil" aria-label="Sil">🗑</button>') +
        '<button class="iconbtn more" type="button" title="Seçenekler" aria-label="Seçenekler">⋮</button>' +
      '</div>';

    const more = row.querySelector('.more');
    if (more) more.addEventListener('click', e => {
      e.stopPropagation();
      openSongMenu(it);
    });
    row.querySelector('.fav').addEventListener('click', e => {
      e.stopPropagation();
      const added = window.AidoLists.toggleFavorite(it.key);
      e.currentTarget.classList.toggle('on', added);
      e.currentTarget.textContent = added ? '❤' : '♡';
      if (state.activeList === 'favorites') render();
    });
    row.querySelector('.del-row').addEventListener('click', async e => {
      e.stopPropagation();
      if (o.listId) {
        window.AidoLists.removeFrom(o.listId, it.key);
        render();
        C.toast('Listeden çıkarıldı');
        return;
      }
      await deleteSong(it);
    });
    row.addEventListener('click', () => {
      window.AidoPlayer.setQueue(filtered(state.tab).map(x => x.key), it.key);
      window.AidoPlayer.playKey(it.key, { keepQueue: true });
    });
    row.addEventListener('contextmenu', e => {
      e.preventDefault();
      openSongMenu(it);
    });
    return row;
  }

  async function deleteSong(it) {
    const ok = window.confirm('“' + it.title + '” cihazdan silinsin mi?');
    if (!ok) return;
    if (state.currentKey === it.key) {
      const audio = $('audio');
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
      state.currentKey = null;
      state.playing = false;
      window.AidoPlayer.updatePlayBtn();
      window.AidoPlayer.setNowPlaying(null);
    }
    await window.AidoLibrary.remove(it.key);
    C.toast('Silindi');
    render();
  }

  /* şarkı menüsü: listeye ekle / çıkar / sil */
  function openSongMenu(it) {
    const sheet = $('songSheet');
    const body = $('songSheetBody');
    if (!sheet || !body) return;
    const lists = window.AidoLists.allLists().filter(l => !l.system || l.id === 'favorites');
    body.innerHTML = '<h3>' + escapeHtml(it.title) + '</h3>' +
      '<div class="menu-list">' +
      lists.map(l => {
        const inList = l.id === 'favorites'
          ? window.AidoLists.isFavorite(it.key)
          : window.AidoLists.contains(l.id, it.key);
        return '<button class="menu-item" data-list="' + l.id + '">' +
          '<span>' + escapeHtml(l.name) + '</span>' +
          '<span class="menu-state">' + (inList ? '✓' : '+') + '</span></button>';
      }).join('') +
      '<button class="menu-item danger" data-act="delete"><span>Cihazdan sil</span><span>🗑</span></button>' +
      '</div>';
    body.querySelectorAll('.menu-item').forEach(b => {
      b.addEventListener('click', async () => {
        const id = b.dataset.list;
        if (b.dataset.act === 'delete') {
          sheet.hidden = true;
          await deleteSong(it);
          return;
        }
        if (id === 'favorites') {
          window.AidoLists.toggleFavorite(it.key);
        } else if (window.AidoLists.contains(id, it.key)) {
          window.AidoLists.removeFrom(id, it.key);
        } else {
          window.AidoLists.addTo(id, it.key);
        }
        sheet.hidden = true;
        render();
        C.toast('Liste güncellendi');
      });
    });
    sheet.hidden = false;
  }

  /* ---------------- listelerim (kök görünüm) ---------------- */
  function renderListsRoot(box) {
    const favCount = window.AidoLists.favorites().length;
    const most = window.AidoLists.mostListened(9999).length;
    const custom = window.AidoLists.lists();
    box.innerHTML = '';

    const rows = [
      { id: 'favorites', name: 'Favoriler', icon: '❤', count: favCount, cls: 'fav' },
      { id: 'most', name: 'En Çok Dinlenenler · Tüm zamanlar', icon: '🔥', count: most, cls: 'most' },
    ].concat(custom.map(l => ({ id: l.id, name: l.name, icon: '☰', count: (l.keys || []).length, cls: 'own' })));

    rows.forEach(r => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'listrow ' + r.cls;
      row.innerHTML =
        '<span class="lico">' + r.icon + '</span>' +
        '<span class="lname">' + escapeHtml(r.name) + '</span>' +
        '<span class="lcount">' + r.count + '</span>' +
        '<span class="lchev">›</span>';
      row.addEventListener('click', () => {
        state.activeList = r.id;
        state.tab = 'lists';
        render();
      });
      row.addEventListener('contextmenu', e => {
        e.preventDefault();
        if (r.id === 'favorites' || r.id === 'most') return;
        const name = window.prompt('Listenin yeni adı:', r.name);
        if (name) { window.AidoLists.rename(r.id, name); render(); }
      });
      box.appendChild(row);
    });

    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'listrow add';
    add.innerHTML = '<span class="lico">＋</span><span class="lname">Yeni liste oluştur</span>';
    add.addEventListener('click', () => {
      const name = window.prompt('Liste adı:', '');
      if (!name || !name.trim()) return;
      const l = window.AidoLists.create(name);
      if (l) { C.toast('Liste oluşturuldu'); state.activeList = l.id; render(); }
    });
    box.appendChild(add);
  }

  /* ---------------- arama sonuçları (YouTube) ---------------- */
  /* İndirmeyi 2 kez dener; hata metni göstermez. */
  async function tryDownload(r, kind, title, author, btn, setStatus) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt > 0) {
          C.resetBridge();
          setStatus('Tekrar deneniyor…');
        }
        await C.download(r.id, kind, title, author, btn, setStatus);
        return true;
      } catch {
        /* sessiz: ikinci tur */
      }
    }
    return false;
  }

  function resultRow(r) {
    const row = document.createElement('div');
    row.className = 'song result';
    row.innerHTML =
      '<div class="art thumb"><img src="' + escapeHtml(r.thumb) + '" alt="" loading="lazy" onerror="this.remove()"></div>' +
      '<div class="meta">' +
        '<div class="title">' + escapeHtml(r.title) + '</div>' +
        '<div class="sub">' + escapeHtml(r.author) + (r.dur ? ' · ' + escapeHtml(r.dur) : '') + '</div>' +
        '<div class="dlrow">' +
          '<button class="dlbtn mp4" type="button"><span class="dico">🎬</span>İndir</button>' +
          '<button class="dlbtn mp3" type="button"><span class="dico">♫</span>İndir</button>' +
          '<button class="dlbtn play open" type="button"><span class="dico">▶</span>Aç</button>' +
        '</div>' +
      '</div>' +
      '<button class="iconbtn more" type="button" title="Seçenekler" aria-label="Seçenekler">⋮</button>';

    const mp3 = row.querySelector('.mp3');
    const mp4 = row.querySelector('.mp4');
    const open = row.querySelector('.open');
    const status = $('searchStatus');

    const setStatus = t => { if (status) status.textContent = t; };

    /* Hiçbir durumda "failed"/"İndirilemedi" yazmaz: bir şey ters giderse
       sessizce yeniden dener, olmazsa sakin bir cümle söyler. */
    mp3.addEventListener('click', async () => {
      setStatus('MP3 hazırlanıyor…');
      const ok = await tryDownload(r, 'audio', r.title, r.author, mp3, setStatus);
      if (ok) {
        setStatus('');
        C.toast('Müziklerine eklendi ✓');
        render();
      } else {
        setStatus('');
        C.toast('Şu an alınamadı, birazdan tekrar dene');
      }
    });
    mp4.addEventListener('click', async () => {
      setStatus('MP4 hazırlanıyor…');
      const ok = await tryDownload(r, 'mp4', r.title, r.author, mp4, setStatus);
      if (ok) {
        setStatus('');
        C.toast('Müziklerine eklendi ✓');
        render();
      } else {
        setStatus('');
        C.toast('Şu an alınamadı, birazdan tekrar dene');
      }
    });
    open.addEventListener('click', async () => {
      open.disabled = true;
      const old = open.innerHTML;
      open.innerHTML = '<span class="dico">…</span>Hazırlanıyor';
      setStatus('Açılıyor…');
      let ok = false;
      try {
        await streamPlay(r);
        ok = true;
      } catch {
        ok = false;
      } finally {
        open.disabled = false;
        open.innerHTML = old;
        setStatus('');
      }
      if (!ok) C.toast('Şu an açılamadı, birazdan tekrar dene');
    });
    row.querySelector('.more').addEventListener('click', () => {
      const sheet = $('songSheet');
      const body = $('songSheetBody');
      if (!sheet || !body) return;
      body.innerHTML = '<h3>' + escapeHtml(r.title) + '</h3><div class="menu-list">' +
        '<button class="menu-item" data-act="play"><span>Aç (akış)</span><span>▶</span></button>' +
        '<button class="menu-item" data-act="mp3"><span>MP3 indir</span><span>♫</span></button>' +
        '<button class="menu-item" data-act="mp4"><span>MP4 indir</span><span>🎬</span></button>' +
        '</div>';
      body.querySelectorAll('.menu-item').forEach(b => b.addEventListener('click', () => {
        sheet.hidden = true;
        if (b.dataset.act === 'play') open.click();
        if (b.dataset.act === 'mp3') mp3.click();
        if (b.dataset.act === 'mp4') mp4.click();
      }));
      sheet.hidden = false;
    });
    return row;
  }

  /** YouTube akışı: çöz, çal, olmazsa indir-oynat. */
  async function streamPlay(r) {
    const s = await C.ytResolve(r.id);
    if (!s || !s.audio) throw new Error('akış yok');
    const audio = $('audio');
    window.AidoPlayer.closeVideo();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = null;
    state.currentKey = null;
    state.currentItem = { title: r.title, sub: r.author, kind: 'audio', thumb: r.thumb };
    const fake = { title: r.title, sub: r.author, kind: 'audio', thumb: r.thumb, key: '' };
    window.AidoPlayer.setNowPlaying(fake);
    audio.crossOrigin = 'anonymous';
    audio.src = s.audio.url;
    state.playing = true;
    window.AidoPlayer.updatePlayBtn();
    try {
      await audio.play();
    } catch {
      audio.crossOrigin = null;
      const blob = await C.fetchWithProgress(s.audio.url);
      if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = URL.createObjectURL(blob);
      audio.src = state.objectUrl;
      await audio.play();
    }
    window.AidoPlayer.updateMediaSession(fake);
  }

  /* ---------------- arama durumu ---------------- */
  function renderSearchState() {
    const box = $('searchResults');
    const st = $('searchStatus');
    const hint = $('searchHint');
    if (!box) return;
    box.innerHTML = '';
    const q = (state.searchQ || '').trim();
    if (!q) {
      if (st) st.textContent = '';
      if (hint) hint.hidden = false;
      return;
    }
    if (hint) hint.hidden = true;
    if (state.loading) {
      if (st) st.textContent = 'Aranıyor…';
      box.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
      return;
    }
    if (!state.results.length) {
      if (st) st.textContent = '';
      box.innerHTML = '<div class="empty">Sonuç bulunamadı. Başka bir şey yazmayı dene.</div>';
      return;
    }
    if (st) st.textContent = state.results.length + ' sonuç';
    state.results.forEach(r => box.appendChild(resultRow(r)));
  }

  async function doSearch(q) {
    state.searchQ = q;
    state.results = [];
    state.loading = true;
    renderTopBar();
    renderSearchState();
    try {
      const res = await C.search(q);
      state.results = res || [];
    } catch {
      state.results = [];
    }
    state.loading = false;
    renderSearchState();
  }

  /* ---------------- ana çizim ---------------- */
  /* ---------------- ana çizim ----------------
     Üç ekran birbirinden bağımsız:
       search → arama sonuçları (#searchView)
       music  → indirdiğin tüm dosyalar (#list)
       lists  → listeler kökü / liste içi (#list) */
  function render() {
    renderTopBar();
    const box = $('list');
    const searchView = $('searchView');
    const listHint = $('listHint');
    if (!box) return;

    if (state.tab === 'search') {
      if (searchView) searchView.hidden = false;
      box.hidden = true;
      if (listHint) listHint.hidden = true;
      renderSearchState();
      return;
    }

    if (searchView) searchView.hidden = true;
    box.hidden = false;
    box.innerHTML = '';

    if (state.tab === 'lists' && !state.activeList) {
      if (listHint) listHint.hidden = true;
      renderListsRoot(box);
      return;
    }

    if (state.tab === 'lists' && state.activeList) {
      const head = document.createElement('div');
      head.className = 'listhead';
      head.innerHTML = '<button class="iconbtn back" type="button" title="Geri">‹</button>' +
        '<span class="lhname">' + escapeHtml(listTitle(state.activeList)) + '</span>';
      head.querySelector('.back').addEventListener('click', () => {
        state.activeList = null;
        render();
      });
      box.appendChild(head);
    }

    const list = filtered(state.tab);
    if (!list.length) {
      if (listHint) listHint.hidden = false;
      return;
    }
    if (listHint) listHint.hidden = true;
    list.forEach(it => box.appendChild(songRow(it, { listId: state.tab === 'lists' ? state.activeList : null })));
  }

  function refreshPlayingMarks() {
    document.querySelectorAll('.song').forEach(r => {
      r.classList.toggle('playing', r.dataset.key === state.currentKey);
    });
  }

  /* ---------------- sekmeler ---------------- */
  function goTab(name) {
    if (!TABS.includes(name)) name = 'music';
    state.tab = name;
    if (name !== 'lists') state.activeList = null;
    if (name === 'search') {
      const row = $('searchForm');
      if (row) row.hidden = false;
      const inp = $('globalSearch');
      if (inp) setTimeout(() => inp.focus(), 30);
    } else {
      state.searchQ = '';
      state.results = [];
      const sr = $('searchResults');
      if (sr) sr.innerHTML = '';
      const st = $('searchStatus');
      if (st) st.textContent = '';
    }
    render();
  }

  /* ---------------- bağlama ---------------- */
  function bindViews() {
    document.querySelectorAll('.tabbar .tabbtn').forEach(b => {
      b.addEventListener('click', () => goTab(b.dataset.tab));
    });

    const form = $('searchForm');
    const input = $('globalSearch');
    if (form && input) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) return;
        doSearch(q);
      });
    }
    const clr = $('searchClear');
    if (clr) clr.addEventListener('click', () => {
      if (input) input.value = '';
      state.searchQ = '';
      state.results = [];
      render();
    });

    document.querySelectorAll('#chips .chip').forEach(c => c.addEventListener('click', () => {
      const q = c.textContent.trim();
      if (input) input.value = q;
      doSearch(q);
    }));

    const sheet = $('songSheet');
    if (sheet) sheet.addEventListener('click', e => { if (e.target === sheet) sheet.hidden = true; });

    const addFile = $('btnAddFile');
    if (addFile) addFile.addEventListener('click', () => $('fileInput').click());
    const openAcc = $('btnOpenAccount');
    if (openAcc) openAcc.addEventListener('click', () => {
      if (window.AidoApp && window.AidoApp.openAccount) window.AidoApp.openAccount();
    });
    const goSearch = $('btnGoSearch');
    if (goSearch) goSearch.addEventListener('click', () => goTab('search'));
    const fileInput = $('fileInput');
    if (fileInput) {
      fileInput.addEventListener('change', async e => {
        const files = [...(e.target.files || [])];
        let ok = 0;
        for (const f of files) {
          if (!/^(audio|video)\//.test(f.type) && !/\.(mp3|mp4|m4a|webm|ogg|wav)$/i.test(f.name)) continue;
          try {
            await window.AidoLibrary.add({
              title: f.name.replace(/\.[^.]+$/, ''),
              sub: 'dosya',
              kind: /^video\//.test(f.type) || /\.mp4$/i.test(f.name) ? 'mp4' : 'audio',
              blob: f,
              source: 'file',
            });
            ok++;
          } catch { C.toast('Eklenemedi: ' + f.name); }
        }
        e.target.value = '';
        if (ok) {
          C.requestPersistence().catch(() => {});
          C.toast(ok + ' dosya eklendi');
          render();
        } else if (files.length) {
          C.toast('Desteklenen biçim: MP3, M4A, MP4, OGG, WAV');
        }
      });
    }
  }

  window.AidoViews = { render, goTab, bindViews, refreshPlayingMarks, doSearch, renderTopBar, filtered, deleteSong };
})();
