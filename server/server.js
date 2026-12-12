/* AİDO yerel sunucu — yt-dlp ile YouTube arama + akış çözer.
   Çalıştır: pip install yt-dlp   (bir kez)
             node server.js        (bu klasörde)
   Sonra aido sitesini aç: arama/oynatma/indirme bu sunucuyu kullanır. */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

// Siteyi de bu sunucudan servis et: sayfa http://127.0.0.1:8787'den açılırsa
// Chrome'un loopback engeli olmaz (aynı köken). GitHub Pages (https) sayfası
// loopback'e erişemez, o yüzden PC'de kullanım adresi bu sunucudur.
const SITE_DIR = path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' };

const PORT = process.env.AIDO_PORT || 8787;
const VERSION = require('../package.json').version;

// yt-dlp çalıştırıcısını bul
const CANDIDATES = [['yt-dlp'], ['python', '-m', 'yt_dlp'], ['py', '-m', 'yt_dlp']];
let YTDLP = null;

function tryRun(cmd, args) {
  return new Promise(res => {
    execFile(cmd, args.concat(['--version']), { timeout: 15000 }, (err, stdout) => {
      res(!err && /^\d{4}\./.test(String(stdout).trim()) ? cmd : null);
    });
  });
}
async function detect() {
  for (const c of CANDIDATES) {
    const ok = await tryRun(c[0], c.slice(1));
    if (ok) { YTDLP = c; return true; }
  }
  return false;
}
function ytdlp(args) {
  return new Promise((resolve, reject) => {
    const [cmd, ...pre] = YTDLP;
    execFile(cmd, pre.concat(args), { timeout: 90000, maxBuffer: 32 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(((stderr || '') + err.message).slice(-400)));
      try { resolve(JSON.parse(stdout)); } catch (e) { reject(e); }
    });
  });
}
const fmtDur = s => {
  if (!s && s !== 0) return '';
  s = Math.round(s); const m = Math.floor(s / 60), x = s % 60;
  return m + ':' + String(x).padStart(2, '0');
};

const streamCache = new Map();
const CACHE_MS = 20 * 60 * 1000;

async function resolveStream(id) {
  const j = await ytdlp(['-J', '--no-playlist', '--no-warnings', 'https://www.youtube.com/watch?v=' + id]);
  const fmts = (j.formats || []).filter(f => f.url);
  const audios = fmts.filter(f => f.vcodec === 'none' && f.acodec !== 'none');
  audios.sort((a, b) => (b.abr || 0) - (a.abr || 0));
  const m4a = audios.find(f => f.ext === 'm4a');
  const bestAudio = m4a || audios[0];
  const prog = fmts.filter(f => f.vcodec !== 'none' && f.acodec !== 'none' && f.ext === 'mp4');
  prog.sort((a, b) => (a.height || 0) - (b.height || 0));
  const vids = fmts.filter(f => f.vcodec !== 'none' && f.acodec === 'none' && f.ext === 'mp4');
  vids.sort((a, b) => (a.height || 0) - (b.height || 0));
  const pack = f => f ? { url: f.url, mimeType: f.mimeType || ('video/' + f.ext), ext: f.ext } : null;
  return {
    title: j.title || '',
    audio: bestAudio ? { url: bestAudio.url, mimeType: bestAudio.mimeType || ('audio/' + bestAudio.ext), ext: bestAudio.ext } : null,
    mp4: pack(prog.length ? prog[Math.min(prog.length - 1, 2)] : null),
    videoOnly: pack(vids.length ? vids[Math.min(vids.length - 1, 3)] : null)
  };
}

/* Aynı video 20 dakika içinde tekrar istenirse yt-dlp yeniden çalışmaz.
   Oynatma anındaki 3-4 sn'lik gecikmenin en büyük sebebi buydu. */
async function resolveCached(id) {
  const hit = streamCache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const data = await resolveStream(id);
  streamCache.set(id, { at: Date.now(), data });
  if (streamCache.size > 200) streamCache.delete(streamCache.keys().next().value);
  return data;
}

// CORS: yalnızca kendi sitemiz ve yerel sayfa. `*` verilirse herhangi bir web sitesi
// kullanıcının 127.0.0.1:8787 sunucusuna istek atıp yt-dlp çalıştırtabilir.
const SITE_ORIGIN = process.env.AIDO_SITE_ORIGIN || 'https://adnanpyw.github.io';
/* Yerel sayfa hangi porttan açılırsa açılsın (bot önizlemesi, canlı sunucu, VS Code…)
   kabul edilir: loopback dışına çıkılmadığı için güvenlik riski yok. */
const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;
const ALLOWED_ORIGINS = new Set([SITE_ORIGIN]);
const originAllowed = origin => !!origin && (ALLOWED_ORIGINS.has(origin) || LOOPBACK.test(origin));

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

  if (originAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    if (!originAllowed(origin)) return json(403, { error: 'kaynak izinli değil' });
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.writeHead(204);
    return res.end();
  }
  const u = new URL(req.url, 'http://localhost');

  try {
    if (u.pathname === '/health') return json(200, { ok: true, app: 'aido-server', ytdlp: !!YTDLP, version: VERSION });

    if (u.pathname === '/search') {
      const q = u.searchParams.get('q') || '';
      if (!q.trim()) return json(400, { error: 'q gerekli' });
      /* `--flat-playlist` yalnız liste sayfasını okur (~1-2 sn).
         Düz `-J` her videoyu tek tek çözdüğü için 6-10 sn gecikme yapıyordu. */
      let j;
      try {
        j = await ytdlp(['-J', '--flat-playlist', '--no-warnings', 'ytsearch12:' + q]);
      } catch {
        j = await ytdlp(['-J', '--no-warnings', 'ytsearch8:' + q]);
      }
      const items = (j.entries || []).filter(e => e.id).map(e => ({
        id: e.id,
        title: e.title || 'Bilinmeyen',
        author: e.uploader || e.channel || e.uploader_id || 'YouTube',
        dur: fmtDur(e.duration),
        thumb: 'https://i.ytimg.com/vi/' + e.id + '/mqdefault.jpg'
      }));
      return json(200, { items });
    }

    if (u.pathname === '/stream') {
      const id = u.searchParams.get('id') || '';
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return json(400, { error: 'geçersiz id' });
      return json(200, await resolveCached(id));
    }

    if (u.pathname === '/download') {
      const id = u.searchParams.get('id') || '';
      const kind = u.searchParams.get('kind') === 'mp4' ? 'mp4' : 'audio';
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return json(400, { error: 'geçersiz id' });
      // Google düz proxy indirmesini kısıyor (60sn+); yt-dlp aynı dosyayı ~3sn'de indiriyor.
      const sel = kind === 'mp4' ? '18/best[ext=mp4][height<=720]/bestvideo[ext=mp4][height<=720]' : '140/bestaudio/best';
      const base = path.join(os.tmpdir(), 'aido-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8));
      const [cmd, ...pre] = YTDLP;
      const stdout = await new Promise((resolve, reject) => {
        execFile(cmd, pre.concat(['-q', '--no-warnings', '-f', sel, '-o', base + '.%(ext)s', '--print', 'after_move:filepath', 'https://www.youtube.com/watch?v=' + id]), { timeout: 180000, maxBuffer: 8 * 1024 * 1024 }, (err, out, stderr) => {
          if (err) return reject(new Error(((stderr || '') + err.message).slice(-300)));
          resolve(out);
        });
      });
      const fp = String(stdout).trim().split(/\r?\n/).filter(Boolean).pop();
      if (!fp || !fs.existsSync(fp)) return json(502, { error: 'dosya oluşmadı' });
      const ext = path.extname(fp).slice(1) || (kind === 'mp4' ? 'mp4' : 'm4a');
      const title = (u.searchParams.get('title') || id).replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'sarki';
      const ctype = kind === 'mp4' ? 'video/mp4' : (ext === 'm4a' ? 'audio/mp4' : ext === 'opus' || ext === 'webm' ? 'audio/webm' : 'application/octet-stream');
      res.writeHead(200, {
        'Content-Type': ctype,
        'Content-Length': fs.statSync(fp).size,
        'Content-Disposition': 'attachment; filename*=UTF-8\'\'' + encodeURIComponent(title + '.' + ext)
      });
      const stream = fs.createReadStream(fp);
      stream.on('close', () => fs.unlink(fp, () => {}));
      return stream.pipe(res);
    }

    // Statik site dosyaları (bir üst klasör)
    // Ham yolu kullan: `new URL()` `..` segmentlerini kendisi normalize ediyor.
    let fp = decodeURIComponent((req.url || '/').split('?')[0]);
    if (fp === '/') fp = '/index.html';
    // Yalnızca SITE_DIR içindeki dosyalar: `..` ile kaçış ve `server/` klasörü reddedilir.
    const rel = path.relative(SITE_DIR, path.join(SITE_DIR, fp));
    const inside = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
    const filePath = path.join(SITE_DIR, fp);
    if (inside && !rel.startsWith('server' + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
      return fs.createReadStream(filePath).pipe(res);
    }
    return json(404, { error: 'bulunamadı' });
  } catch (e) {
    return json(502, { error: String(e.message || e).slice(0, 300) });
  }
});

detect().then(ok => {
  if (!ok) {
    console.error('[AİDO] yt-dlp bulunamadı! Önce kur:  pip install yt-dlp');
    process.exit(1);
  }
  server.listen(PORT, () => console.log('[AİDO] sunucu hazır: http://127.0.0.1:' + PORT + ' (yt-dlp bulundu)'));
});
