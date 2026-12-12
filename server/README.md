# AİDO Sunucu (yerel)

Public sunucular (Invidious/Piped) YouTube tarafından sık sık engellenir.
Bu küçük sunucu, kendi bilgisayarından YouTube araması + ses/video akışı çözer.
Site önce bunu dener (`http://127.0.0.1:8787`).

## Çalıştırma
1. `pip install yt-dlp` (bir kez)
2. `baslat.bat` dosyasına çift tıkla (veya: `node server.js`)
3. AİDO sitesini aç → 🔍 Keşfet'ten ara, ▶ çal, 🎵/🎥 indir, + kitaplığa ekle

Sunucu çalışırken pencere açık kalmalı. Kapatırsan site public sunuculara düşer
(onlar da yoğun/engelliyse butonlar cevap veremez).

## Uçlar
- `GET /health`
- `GET /search?q=era7` → `{items:[{id,title,author,dur,thumb}]}`
- `GET /stream?id=VIDEOID` → `{audio:{url,mimeType}, mp4, videoOnly}`
