/* Uçtan uca köprü testi: gerçek yt-dlp + gerçek sunucu.
   Amaç: tarayıcının yaptığı isteğin aynısını (Origin başlığıyla) atıp
   arama → akış → indirme zincirinin gerçekten çalıştığını görmek.
   Çalıştır: node tests/bridge-live.cjs   (yt-dlp kurulu olmalı) */
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.AIDO_LIVE_PORT || 8931);
const BASE = 'http://127.0.0.1:' + PORT;
const ORIGIN = 'http://127.0.0.1:62506';

function req(p, headers = {}, ms = 60000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('zaman aşımı ' + p)), ms);
    http.get(BASE + p, { headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        clearTimeout(t);
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
      });
    }).on('error', e => { clearTimeout(t); reject(e); });
  });
}

const say = (ok, ad, ek = '') => console.log((ok ? '✓' : '✗') + ' ' + ad + (ek ? '  ' + ek : ''));

(async () => {
  const srv = spawn(process.execPath, [path.join(ROOT, 'server', 'server.js')], {
    env: { ...process.env, AIDO_PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let hata = '';
  srv.stderr.on('data', d => (hata += d));

  const bitis = () => { try { srv.kill(); } catch { /* yok */ } };
  try {
    // sunucunun açılmasını bekle
    for (let i = 0; i < 40; i++) {
      try { await req('/health', {}, 1500); break; } catch { await new Promise(r => setTimeout(r, 300)); }
    }

    const h = await req('/health', { Origin: ORIGIN }, 5000);
    say(h.status === 200 && JSON.parse(h.body).ytdlp === true, 'sağlık + yt-dlp', JSON.parse(h.body).version || '');
    say(h.headers['access-control-allow-origin'] === ORIGIN, 'CORS: yerel önizleme kaynağı kabul edildi');

    const yabanci = await req('/health', { Origin: 'https://kotu.example' }, 5000);
    say(!yabanci.headers['access-control-allow-origin'], 'CORS: yabancı kaynak reddedildi');

    let t = Date.now();
    const s = await req('/search?q=' + encodeURIComponent('sezen aksu'), { Origin: ORIGIN }, 40000);
    const items = s.status === 200 ? JSON.parse(s.body).items : [];
    say(items.length > 0, 'arama sonucu', items.length + ' sonuç · ' + (Date.now() - t) + ' ms');
    if (!items.length) throw new Error('arama boş');

    const id = items[0].id;
    t = Date.now();
    const st = await req('/stream?id=' + id, { Origin: ORIGIN }, 60000);
    const akis = st.status === 200 ? JSON.parse(st.body) : {};
    say(!!(akis.audio && akis.audio.url), 'ses akışı çözüldü', (Date.now() - t) + ' ms');

    t = Date.now();
    await req('/stream?id=' + id, { Origin: ORIGIN }, 20000);
    say(Date.now() - t < 500, 'aynı video ikinci kez (önbellek)', (Date.now() - t) + ' ms');

    t = Date.now();
    const d = await req('/download?id=' + id + '&kind=audio&title=deneme', { Origin: ORIGIN }, 180000);
    say(d.status === 200 && d.body.length > 100000, 'MP3 indirme', Math.round(d.body.length / 1024) + ' KB · ' + (Date.now() - t) + ' ms');

    t = Date.now();
    const v = await req('/download?id=' + id + '&kind=mp4&title=deneme', { Origin: ORIGIN }, 180000);
    say(v.status === 200 && v.body.length > 100000, 'MP4 indirme', Math.round(v.body.length / 1024) + ' KB · ' + (Date.now() - t) + ' ms');
  } catch (e) {
    console.log('✗ HATA:', e.message);
    if (hata) console.log(hata.slice(-400));
    process.exitCode = 1;
  } finally {
    bitis();
  }
})();
