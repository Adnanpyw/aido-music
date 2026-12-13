/* AİDO — kişisel listeler, favoriler ve dinleme sayacı.
   Hepsi cihazda (localStorage) tutulur; hesaba göre ayrı anahtar kullanılır. */
(() => {
  'use strict';

  const LISTS = 'aido.lists.v1';
  const STATS = 'aido.stats.v1';
  const LAST = 'aido.last.v1';

  const read = (k, def) => {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : def;
    } catch { return def; }
  };
  const write = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch { return false; }
  };

  const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* Listeler: [{ id, name, icon, createdAt, keys: [] }] — ilk üçü sabit sistem listeleri */
  const SYSTEM = [
    { id: 'favorites', name: 'Favoriler', icon: 'heart', system: true },
    { id: 'most', name: 'En Çok Dinlenenler', icon: 'flame', system: true },
  ];

  function lists() {
    const all = read(LISTS, []);
    return Array.isArray(all) ? all : [];
  }
  function saveLists(all) { return write(LISTS, all); }

  function allLists() {
    /* sistem listeleri + kullanıcı listeleri */
    const fav = favorites();
    const custom = lists();
    return SYSTEM.map(s => ({
      id: s.id,
      name: s.name,
      icon: s.icon,
      system: true,
      count: s.id === 'favorites' ? fav.length : mostListened(9999).length,
    })).concat(custom.map(l => ({
      id: l.id, name: l.name, icon: l.icon || 'list', system: false,
      count: (l.keys || []).length,
    })));
  }

  function create(name) {
    const clean = String(name || '').trim().slice(0, 60);
    if (!clean) return null;
    const all = lists();
    const item = { id: uid(), name: clean, icon: 'list', createdAt: Date.now(), keys: [] };
    all.push(item);
    saveLists(all);
    return item;
  }

  function rename(id, name) {
    const all = lists();
    const l = all.find(x => x.id === id);
    if (!l) return false;
    const clean = String(name || '').trim().slice(0, 60);
    if (!clean) return false;
    l.name = clean;
    return saveLists(all);
  }

  function removeList(id) {
    const all = lists().filter(x => x.id !== id);
    return saveLists(all);
  }

  function get(id) {
    return lists().find(x => x.id === id) || null;
  }

  function addTo(id, key) {
    const all = lists();
    const l = all.find(x => x.id === id);
    if (!l) return false;
    l.keys = Array.isArray(l.keys) ? l.keys : [];
    if (!l.keys.includes(key)) l.keys.push(key);
    return saveLists(all);
  }

  function removeFrom(id, key) {
    const all = lists();
    const l = all.find(x => x.id === id);
    if (!l) return false;
    l.keys = (l.keys || []).filter(k => k !== key);
    return saveLists(all);
  }

  function contains(id, key) {
    const l = get(id);
    return !!l && (l.keys || []).includes(key);
  }

  /* ---------------- favoriler ---------------- */
  function favorites() {
    const f = read(STATS, {}).fav;
    return Array.isArray(f) ? f : [];
  }
  function isFavorite(key) { return favorites().includes(key); }
  function toggleFavorite(key) {
    const st = read(STATS, {});
    const fav = Array.isArray(st.fav) ? st.fav : [];
    const i = fav.indexOf(key);
    if (i >= 0) fav.splice(i, 1);
    else fav.unshift(key);
    st.fav = fav;
    write(STATS, st);
    return i < 0;
  }

  /* ---------------- dinleme sayacı ---------------- */
  function bump(key) {
    const st = read(STATS, {});
    const counts = st.counts && typeof st.counts === 'object' ? st.counts : {};
    counts[key] = (counts[key] || 0) + 1;
    st.counts = counts;
    st.lastPlayed = Date.now();
    write(STATS, st);
  }
  function countOf(key) {
    const st = read(STATS, {});
    return (st.counts && st.counts[key]) || 0;
  }
  function totalPlays() {
    const st = read(STATS, {});
    const c = st.counts || {};
    return Object.values(c).reduce((a, b) => a + b, 0);
  }
  /** Çok dinlenenler: sayaç sırasına göre anahtarlar. */
  function mostListened(limit) {
    const st = read(STATS, {});
    const c = st.counts || {};
    const keys = Object.keys(c).sort((a, b) => c[b] - c[a]);
    return limit ? keys.slice(0, limit) : keys;
  }

  /* ---------------- son çalınan ---------------- */
  function rememberLast(rec) {
    write(LAST, rec || null);
  }
  function lastPlayed() {
    return read(LAST, null);
  }

  window.AidoLists = {
    allLists, lists, create, rename, removeList, get,
    addTo, removeFrom, contains,
    favorites, isFavorite, toggleFavorite,
    bump, countOf, totalPlays, mostListened,
    rememberLast, lastPlayed,
  };
})();
