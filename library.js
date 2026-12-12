/* AİDO çevrimdışı kitaplık — IndexedDB.
   İndirilen MP3/MP4 dosyaları blob olarak burada durur; site kapatılıp açılınca da kalır.
   Sıra kullanıcıya özeldir (auth.js → libraryKey()) ve sürükle-bırak ile değişir. */
(function () {
  'use strict';

  const DB_NAME = 'aido-media';
  const DB_VER = 1;
  const STORE = 'files';
  let dbp = null;

  function db() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('db'));
    });
    return dbp;
  }

  async function tx(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const store = t.objectStore(STORE);
      let out;
      try {
        out = fn(store);
      } catch (e) {
        reject(e);
        return;
      }
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
      t.onerror = () => reject(t.error || new Error('tx'));
      t.onabort = () => reject(t.error || new Error('abort'));
    });
  }

  /* ---- meta listesi (localStorage, küçük) ---- */
  const META = 'aido.library.v1';
  const read = (k, def) => {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : def;
    } catch {
      return def;
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };

  function metaKey() {
    return window.AidoAuth ? window.AidoAuth.libraryKey() : META;
  }

  function list() {
    const all = read(metaKey(), []);
    return Array.isArray(all) ? all : [];
  }

  function saveList(items) {
    return write(metaKey(), items);
  }

  function keyFor(item) {
    return item.ytId ? 'yt:' + item.ytId + ':' + (item.kind || 'audio') : 'file:' + item.hash;
  }

  async function hashBlob(blob) {
    const buf = await blob.arrayBuffer();
    if (window.crypto && crypto.subtle) {
      const d = await crypto.subtle.digest('SHA-256', buf);
      return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
    }
    // yedek: FNV-1a (yalnız https olmayan yerel sayfa için)
    let h = 0x811c9dc5;
    const v = new Uint8Array(buf);
    for (let i = 0; i < v.length; i++) {
      h ^= v[i];
      h = (h * 0x01000193) >>> 0;
    }
    return 'f' + h.toString(16);
  }

  async function putBlob(key, blob, mime) {
    await tx('readwrite', s => s.put({ key, blob, mime: mime || blob.type || 'application/octet-stream', size: blob.size, at: Date.now() }));
  }

  async function getBlob(key) {
    const rec = await tx('readonly', s => s.get(key));
    return rec && rec.blob ? rec.blob : null;
  }

  async function delBlob(key) {
    await tx('readwrite', s => s.delete(key));
  }

  async function clearAll() {
    await tx('readwrite', s => s.clear());
    saveList([]);
  }

  /* İndirileni kaydet: blob'u DB'ye, meta'yı listeye yazar. */
  async function add({ title, sub, ytId, kind, blob, mime, source }) {
    const item = {
      key: '',
      title: String(title || 'Adsız').slice(0, 200),
      sub: String(sub || '').slice(0, 200),
      ytId: ytId || '',
      kind: kind === 'mp4' ? 'mp4' : 'audio',
      source: source || 'download',
      size: blob ? blob.size : 0,
      mime: mime || (blob ? blob.type : ''),
      addedAt: Date.now(),
    };
    item.hash = blob ? await hashBlob(blob) : '';
    item.key = keyFor(item);
    const items = list();
    const existing = items.findIndex(x => x.key === item.key);
    if (existing >= 0) {
      item.addedAt = items[existing].addedAt;
      items[existing] = item;
    } else {
      items.push(item);
    }
    if (!saveList(items)) throw new Error('storage');
    if (blob) await putBlob(item.key, blob, item.mime);
    return item;
  }

  async function remove(key) {
    const items = list().filter(x => x.key !== key);
    saveList(items);
    await delBlob(key);
    return items;
  }

  function move(fromKey, toKey) {
    const items = list();
    const from = items.findIndex(x => x.key === fromKey);
    const to = items.findIndex(x => x.key === toKey);
    if (from < 0 || to < 0 || from === to) return items;
    const [it] = items.splice(from, 1);
    items.splice(to, 0, it);
    saveList(items);
    return items;
  }

  function moveTo(fromKey, index) {
    const items = list();
    const from = items.findIndex(x => x.key === fromKey);
    if (from < 0) return items;
    const [it] = items.splice(from, 1);
    const at = Math.max(0, Math.min(items.length, index));
    items.splice(at, 0, it);
    saveList(items);
    return items;
  }

  async function usage() {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const e = await navigator.storage.estimate();
        return { used: e.usage || 0, quota: e.quota || 0 };
      }
    } catch { /* yok say */ }
    return { used: 0, quota: 0 };
  }

  function search(query) {
    const q = String(query || '').toLocaleLowerCase('tr').trim();
    const items = list();
    if (!q) return items;
    return items.filter(x => (x.title + ' ' + x.sub).toLocaleLowerCase('tr').includes(q));
  }

  window.AidoLibrary = { list, saveList, add, remove, move, moveTo, getBlob, usage, search, hashBlob, clearAll };
})();
