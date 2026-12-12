/* AİDO yerel sunucu — yt-dlp ile YouTube arama + akış çözer.
   Çalıştır: pip install yt-dlp   (bir kez)
             node server.js        (bu klasörde)
   Sonra aido sitesini aç: arama/oynatma/indirme bu sunucuyu kullanır. */
const http = require('http');
const { execFile } = require('child_process');

const PORT = process.env.AIDO_PORT || 8787;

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

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://localhost');
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

  try {
    if (u.pathname === '/health') return json(200, { ok: true, app: 'aido-server', ytdlp: !!YTDLP });

    if (u.pathname === '/search') {
      const q = u.searchParams.get('q') || '';
      if (!q.trim()) return json(400, { error: 'q gerekli' });
      const j = await ytdlp(['-J', '--flat-playlist', '--no-warnings', 'ytsearch10:' + q]);
      const items = (j.entries || []).filter(e => e.id).map(e => ({
        id: e.id,
        title: e.title || 'Bilinmeyen',
        author: e.uploader || e.channel || 'YouTube',
        dur: fmtDur(e.duration),
        thumb: 'https://i.ytimg.com/vi/' + e.id + '/mqdefault.jpg'
      }));
      return json(200, { items });
    }

    if (u.pathname === '/stream') {
      const id = u.searchParams.get('id') || '';
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return json(400, { error: 'geçersiz id' });
      return json(200, await resolveStream(id));
    }

    if (u.pathname === '/download') {
      const id = u.searchParams.get('id') || '';
      const kind = u.searchParams.get('kind') === 'mp4' ? 'mp4' : 'audio';
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return json(400, { error: 'geçersiz id' });
      const r = await resolveStream(id);
      const target = kind === 'mp4' ? (r.mp4 || r.videoOnly) : r.audio;
      if (!target) return json(404, { error: 'dosya yok' });
      const up = await fetch(target.url, { redirect: 'follow' });
      if (!up.ok || !up.body) return json(502, { error: 'akış alınamadı' });
      const title = (u.searchParams.get('title') || r.title || 'sarki').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'sarki';
      const ext = kind === 'mp4' ? 'mp4' : (target.ext === 'webm' ? 'opus' : (target.ext || 'm4a'));
      res.writeHead(200, {
        'Content-Type': target.mimeType || 'application/octet-stream',
        'Content-Disposition': 'attachment; filename*=UTF-8\'\'' + encodeURIComponent(title + '.' + ext)
      });
      const { Readable } = require('stream');
      return Readable.fromWeb(up.body).pipe(res);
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
