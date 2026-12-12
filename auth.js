/* AİDO hesapları — tamamen cihaz içi.
   Kayıt/giriş/oturum + kullanıcıya özel çevrimdışı kitaplık.
   Parola PBKDF2-SHA256 (210.000 tur) ile özetlenir; düz metin saklanmaz.
   İsteğe bağlı: AIDO_API (küçük sunucu) varsa oraya da kayıt denenir. */
(function () {
  'use strict';

  const USERS_KEY = 'aido.users.v1';
  const SESSION_KEY = 'aido.session.v1';
  const ITER = 210000;
  const enc = new TextEncoder();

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
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  const unhex = s => new Uint8Array(s.match(/.{2}/g).map(x => parseInt(x, 16)));

  function cryptoOk() {
    return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues);
  }

  async function derive(password, saltHex) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: unhex(saltHex), iterations: ITER, hash: 'SHA-256' },
      key,
      256,
    );
    return hex(bits);
  }

  function newSalt() {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return hex(b);
  }

  const norm = u => String(u || '').trim().toLowerCase();

  function users() {
    const u = read(USERS_KEY, {});
    return u && typeof u === 'object' ? u : {};
  }

  function publicUser(rec) {
    if (!rec) return null;
    return { u: rec.u, name: rec.name, createdAt: rec.createdAt, email: rec.email || '' };
  }

  function validUser(name) {
    return /^[a-z0-9_.]{3,20}$/i.test(String(name || '').trim());
  }
  function validPass(pw) {
    return typeof pw === 'string' && pw.length >= 6 && pw.length <= 200;
  }

  async function signup({ username, password, name, email }) {
    if (!validUser(username)) throw new Error('auth.err.user');
    if (!validPass(password)) throw new Error('auth.err.pw');
    if (!cryptoOk()) throw new Error('auth.err.secure');
    const key = norm(username);
    const all = users();
    if (all[key]) throw new Error('auth.err.taken');
    const salt = newSalt();
    const hash = await derive(password, salt);
    const rec = {
      u: String(username).trim(),
      name: String(name || '').trim().slice(0, 40) || String(username).trim(),
      email: String(email || '').trim().slice(0, 80),
      salt,
      hash,
      iter: ITER,
      algo: 'pbkdf2-sha256',
      createdAt: Date.now(),
    };
    all[key] = rec;
    if (!write(USERS_KEY, all)) throw new Error('auth.err.storage');
    write(SESSION_KEY, { u: rec.u, at: Date.now() });
    return publicUser(rec);
  }

  async function login(username, password) {
    const all = users();
    const rec = all[norm(username)];
    if (!rec) throw new Error('auth.err.credentials');
    if (!cryptoOk()) throw new Error('auth.err.secure');
    const hash = await derive(String(password || ''), rec.salt);
    if (hash !== rec.hash) throw new Error('auth.err.credentials');
    write(SESSION_KEY, { u: rec.u, at: Date.now() });
    return publicUser(rec);
  }

  function logout() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch { /* yok say */ }
  }

  function current() {
    const s = read(SESSION_KEY, null);
    if (!s || !s.u) return null;
    const rec = users()[norm(s.u)];
    return rec ? publicUser(rec) : null;
  }

  /* Kullanıcıya özel kitaplık anahtarı; misafir için 'guest' */
  function libraryKey() {
    const me = current();
    return 'aido.library.' + (me ? norm(me.u) : 'guest');
  }

  function guestLibraryKey() {
    return 'aido.library.guest';
  }

  /* Misafirken indirilenleri hesaba taşı */
  function adoptGuestLibrary() {
    const me = current();
    if (!me) return 0;
    const g = read(guestLibraryKey(), []);
    if (!Array.isArray(g) || !g.length) return 0;
    const mine = read(libraryKey(), []);
    const have = new Set(mine.map(x => x.key));
    let added = 0;
    for (const item of g) {
      if (!item || have.has(item.key)) continue;
      mine.push(item);
      have.add(item.key);
      added++;
    }
    write(libraryKey(), mine);
    write(guestLibraryKey(), []);
    return added;
  }

  window.AidoAuth = {
    signup,
    login,
    logout,
    current,
    libraryKey,
    guestLibraryKey,
    adoptGuestLibrary,
    validUser,
    validPass,
    cryptoOk,
    USERS_KEY,
    SESSION_KEY,
    ITER,
  };
})();
