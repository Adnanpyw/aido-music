# 🎵 AİDO — Müzik

**🌐 Canlı site: https://adnanpyw.github.io/aido-music/**

Telefondan ve bilgisayardan açılan modern müzik uygulaması (PWA). Ara, indir, kendi dosyalarını ekle, ekolayzer ile dinle — indirdiğin şarkılar cihazında kalıcı saklanır, uygulama kapansa da yerinde durur.

> **Siteyi hemen aç:** https://adnanpyw.github.io/aido-music/
> Telefonda “Ana ekrana ekle” dersen uygulama gibi açılır.

## Özellikler — AİDO 3.2

- **Üç sekme:** Ara · Müziklerim · Listelerim (arama, kitaplığından tamamen ayrı ekran)
- **Mini AI Asistan 🤖:** Sağ alttaki yuvarlak robot düğmesi (rengi aktif temayla değişir) — 348 soru-cevap hafızası, günlük sorular (saat/tarih/hesap makinesi/genel bilgi), sohbeti cihazda hatırlar, kurucusunun **Adnan** olduğunu söyler
- **Uygulamayı indir / kur ⤓:** Üst çubuk ve Ayarlar'da kurulum düğmesi — Android'de ana ekrana uygulama, bilgisayarda masaüstü uygulaması gibi kurulur (PWA)
- **4 tema:** Kırmızı-beyaz (varsayılan) · Siyah · Kırmızı · Turuncu — Ayarlar → Tema kartlarından seçilir, hatırlanır
- **Ekolayzer:** 6 bant (60 Hz – 6 kHz) + bas ayarı + 6 hazır ayar (Düz, Bas, Vokal, Pop, Rock, Gece)
- **Kalıcı hafıza:** İndirilen ve eklenen dosyalar cihazın kalıcı depolamasında saklanır
- **Dosya ekleme:** MP3, M4A, MP4, OGG, WAV, FLAC — telefonun dosya seçicisinden ekleyip direkt çal
- **Listeler:** Favoriler ❤, En Çok Dinlenen 🔥 ve kendi kişisel listelerin
- **Oynatıcı:** Karıştır / tekrar, süre çubuğu, medya tuşları, video katmanı
- **Hesap:** Cihaz üzerinde hesap açma, misafir kitaplığını hesaba taşıma

## Lisans

**Developer by Adnan** · Creator by Adnan · © 2026 Adnan Devs

Bu uygulama kişisel kullanım için geliştirildi. İndirilen içeriklerin hakları ait olduğu sanatçı ve yapımcılara aittir.

## Yerel çalıştırma

```bash
npm start            # http://127.0.0.1:8787  (arama + indirme için yt-dlp gerekir)
npm test             # birim + sunucu testleri (79 test)
node tests/dom-smoke.cjs
```

## Yapı

```
index.html            üst çubuk, sekmeler, alt oynatıcı, sayfalar
style.css             4 tema + mobil/masaüstü görünüm
js/core.js            arama, indirme, ayarlar, kalıcı depolama
js/audio-fx.js        Web Audio ekolayzer (6 bant + bas)
js/player.js          oynatıcı, kuyruk, karıştır/tekrar
js/views.js           Ara / Müziklerim / Listelerim ekranları
js/assistant.js       sağ alt mini robot asistan (348 soru-cevap, çevrimdışı beyin)
js/app.js             tema, hesap, ayarlar menüsü, lisans, uygulama kurulumu
library.js            IndexedDB kitaplık (kalıcı)
server/server.js      yerel arama/indirme köprüsü (yt-dlp)
```

Değişiklik gerekçesi ve ölçümler için bkz. [`DEGISIKLIKLER.md`](DEGISIKLIKLER.md).

---

**🌐 Site:** https://adnanpyw.github.io/aido-music/
