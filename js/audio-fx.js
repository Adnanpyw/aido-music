/* AİDO — ses efektleri: 6 bantlı ekolayzer + bas yükseltme.
   Web Audio API. Ses öğesi ilk çalındığında zincir kurulur:
     <audio> → basShelf → 6×peaking → masterGain → hoparlör
   Tarayıcı Web Audio desteklemiyorsa sessizce devre dışı kalır (çalma bozulmaz). */
(() => {
  'use strict';

  const C = window.AidoCore;
  const { $, toast, escapeHtml } = C;

  const BANDS = [60, 150, 400, 1000, 2400, 6000];
  const PRESETS = {
    flat: { name: 'Düz', gains: [0, 0, 0, 0, 0, 0], bass: 0 },
    bass: { name: 'Bas', gains: [7, 5, 2, 0, -1, -2], bass: 5 },
    vocal: { name: 'Vokal', gains: [-2, -1, 1, 4, 5, 3], bass: -1 },
    pop: { name: 'Pop', gains: [3, 2, 0, 1, 3, 4], bass: 2 },
    rock: { name: 'Rock', gains: [5, 3, -1, -1, 2, 5], bass: 3 },
    night: { name: 'Gece', gains: [4, 2, 0, -2, -3, -5], bass: 4 },
  };

  const KEY = 'aido.eq.v1';
  const DEFAULTS = { enabled: false, preset: 'flat', gains: [0, 0, 0, 0, 0, 0], bass: 0 };

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      const v = raw ? JSON.parse(raw) : null;
      if (!v || !Array.isArray(v.gains) || v.gains.length !== BANDS.length) {
        return JSON.parse(JSON.stringify(DEFAULTS));
      }
      return {
        enabled: !!v.enabled,
        preset: PRESETS[v.preset] ? v.preset : 'custom',
        gains: v.gains.map(g => Math.max(-12, Math.min(12, Number(g) || 0))),
        bass: Math.max(-12, Math.min(12, Number(v.bass) || 0)),
      };
    } catch {
      return JSON.parse(JSON.stringify(DEFAULTS));
    }
  }
  function write(patch) {
    const next = Object.assign(read(), patch || {});
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* yok say */ }
    return next;
  }

  /* ---------------- grafik ---------------- */
  let ctx = null;
  let filters = [];
  let bass = null;
  let master = null;
  let wired = false;

  function supported() {
    return typeof window.AudioContext === 'function' || typeof window.webkitAudioContext === 'function';
  }

  /* audio öğesine bir kez bağlan; çalma sırasında ctx yeniden başlatılır */
  function wire() {
    if (wired) return true;
    const audio = $('audio');
    if (!audio || !supported()) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      filters = BANDS.map((hz, i) => {
        const f = ctx.createBiquadFilter();
        f.type = 'peaking';
        f.frequency.value = hz;
        f.Q.value = 1.1;
        f.gain.value = 0;
        return f;
      });
      bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 120;
      bass.gain.value = 0;
      master = ctx.createGain();
      master.gain.value = 1;

      let node = src;
      node.connect(bass);
      node = bass;
      filters.forEach(f => { node.connect(f); node = f; });
      node.connect(master);
      master.connect(ctx.destination);

      wired = true;
      apply(read());
      return true;
    } catch {
      ctx = null;
      filters = [];
      bass = null;
      master = null;
      return false;
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function apply(s) {
    if (!wired) return;
    const on = !!s.enabled;
    filters.forEach((f, i) => { f.gain.value = on ? s.gains[i] : 0; });
    if (bass) bass.gain.value = on ? s.bass : 0;
    if (master) master.gain.value = 1;
  }

  /* ---------------- arayüz ---------------- */
  function bandRow(hz, i, s) {
    const val = s.gains[i];
    return '<div class="eq-band">' +
      '<span class="eq-val" data-val="' + i + '">' + (val > 0 ? '+' : '') + val + '</span>' +
      '<input type="range" min="-12" max="12" step="1" value="' + val + '" data-band="' + i + '" ' +
      'aria-label="' + hz + ' Hz" />' +
      '<span class="eq-hz">' + (hz >= 1000 ? (hz / 1000) + 'k' : hz) + '</span>' +
      '</div>';
  }

  function bodyHtml() {
    const s = read();
    return '<h3>Ekolayzer</h3>' +
      '<div class="eq-head">' +
      '<p class="sheet-sub" style="margin:0">Sesi kendi zevkine göre ayarla.</p>' +
      '<label class="switch"><input type="checkbox" id="eqOn"' + (s.enabled ? ' checked' : '') + ' />' +
      '<span></span></label>' +
      '</div>' +
      '<div class="eq-presets" id="eqPresets">' +
      Object.keys(PRESETS).map(k =>
        '<button class="eq-preset' + (s.preset === k ? ' on' : '') + '" type="button" data-preset="' + k + '">' +
        escapeHtml(PRESETS[k].name) + '</button>').join('') +
      '</div>' +
      '<div class="eq-bands" id="eqBands">' +
      BANDS.map((hz, i) => bandRow(hz, i, s)).join('') +
      '</div>' +
      '<p class="eq-note">Bas: <b id="eqBassVal">' + (s.bass > 0 ? '+' : '') + s.bass + '</b></p>' +
      '<input type="range" id="eqBass" min="-12" max="12" step="1" value="' + s.bass + '" style="width:100%" aria-label="Bas" />' +
      '<p class="eq-note" id="eqHint">' + (supported()
        ? 'Ayar hemen uygulanır ve hatırlanır.'
        : 'Bu tarayıcı ekolayzeri desteklemiyor; ses normal çalar.') + '</p>';
  }

  function open() {
    const sheet = $('eqSheet');
    const body = $('eqBody');
    if (!sheet || !body) return;
    body.innerHTML = bodyHtml();
    sheet.hidden = false;
    wireUi();
    const card = sheet.querySelector('.sheet-card');
    if (card) card.scrollTop = 0;
  }

  function wireUi() {
    const body = $('eqBody');
    if (!body) return;

    const on = body.querySelector('#eqOn');
    if (on) on.addEventListener('change', () => {
      const s = write({ enabled: on.checked });
      wire();
      resume();
      apply(s);
      toast(on.checked ? 'Ekolayzer açık' : 'Ekolayzer kapalı');
    });

    body.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
      const key = b.dataset.preset;
      const p = PRESETS[key];
      if (!p) return;
      const s = write({ preset: key, gains: p.gains.slice(), bass: p.bass, enabled: true });
      wire();
      resume();
      apply(s);
      body.querySelectorAll('[data-preset]').forEach(x => x.classList.toggle('on', x.dataset.preset === key));
      body.querySelectorAll('[data-band]').forEach(inp => {
        const i = Number(inp.dataset.band);
        inp.value = s.gains[i];
        const lbl = body.querySelector('[data-val="' + i + '"]');
        if (lbl) lbl.textContent = (s.gains[i] > 0 ? '+' : '') + s.gains[i];
      });
      const bv = body.querySelector('#eqBassVal');
      const bi = body.querySelector('#eqBass');
      if (bi) bi.value = s.bass;
      if (bv) bv.textContent = (s.bass > 0 ? '+' : '') + s.bass;
      const sw = body.querySelector('#eqOn');
      if (sw) sw.checked = true;
    }));

    body.querySelectorAll('[data-band]').forEach(inp => inp.addEventListener('input', () => {
      const i = Number(inp.dataset.band);
      const s = read();
      s.gains[i] = Number(inp.value);
      s.preset = 'custom';
      s.enabled = true;
      write(s);
      wire();
      resume();
      apply(s);
      const lbl = body.querySelector('[data-val="' + i + '"]');
      if (lbl) lbl.textContent = (s.gains[i] > 0 ? '+' : '') + s.gains[i];
      body.querySelectorAll('[data-preset]').forEach(x => x.classList.remove('on'));
      const sw = body.querySelector('#eqOn');
      if (sw) sw.checked = true;
    }));

    const bi = body.querySelector('#eqBass');
    if (bi) bi.addEventListener('input', () => {
      const s = read();
      s.bass = Number(bi.value);
      s.preset = 'custom';
      s.enabled = true;
      write(s);
      wire();
      resume();
      apply(s);
      const bv = body.querySelector('#eqBassVal');
      if (bv) bv.textContent = (s.bass > 0 ? '+' : '') + s.bass;
      body.querySelectorAll('[data-preset]').forEach(x => x.classList.remove('on'));
      const sw = body.querySelector('#eqOn');
      if (sw) sw.checked = true;
    });
  }

  window.AidoAudioFx = { open, apply: () => apply(read()), resume, wire, supported, read, write, PRESETS, BANDS };
})();
