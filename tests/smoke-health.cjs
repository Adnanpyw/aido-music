/* Gerçek yt-dlp kurulu ortamda /health duman testi.
   Sunucu arka planda başlatılır, /health yanıtı beklenir, süreç kapatılır. */
const { spawn } = require('node:child_process');
const http = require('node:http');

const PORT = process.env.AIDO_TEST_PORT || '8801';
const srv = spawn(process.execPath, ['server/server.js'], {
  env: { ...process.env, AIDO_PORT: PORT },
  stdio: ['ignore', 'pipe', 'inherit'],
});

const deadline = Date.now() + 60000;
let done = false;

function finish(code, msg) {
  if (done) return;
  done = true;
  if (msg) console.log(msg);
  srv.kill();
  setTimeout(() => process.exit(code), 100);
}

function poll() {
  if (Date.now() > deadline) return finish(1, 'zaman aşımı: /health yanıt vermedi');
  http
    .get('http://127.0.0.1:' + PORT + '/health', res => {
      let body = '';
      res.on('data', c => (body += c));
      res.on('end', () => {
        let j;
        try {
          j = JSON.parse(body);
        } catch {
          return finish(1, 'geçersiz JSON: ' + body.slice(0, 200));
        }
        console.log(body.trim());
        if (!j.ok) return finish(1, 'health ok değil');
        if (!j.ytdlp) return finish(1, 'yt-dlp bulunamadı');
        finish(0);
      });
    })
    .on('error', () => setTimeout(poll, 300));
}

srv.stdout.on('data', d => process.stdout.write(String(d)));
srv.on('exit', code => {
  if (!done) finish(1, 'sunucu erken kapandı: ' + code);
});
poll();
