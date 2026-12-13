# AİDO 3.1 — yeni arayüz

WhatsApp'taki 6 ekran görüntüsündeki düzen uygulandı: **gece mavisi üst çubuk + turuncu vurgu**,
dört sekme, sabit alt oynatıcı. Bilgisayarda ve telefonda çalışır (PWA).

## Ne değişti

| Önce | Şimdi |
|---|---|
| Keşfet / Çevrimdışı iki sekme | **VİDEOLARIM · MYT · MÜZİKLERİM · LİSTELERİM** dört sekme |
| Tek `app.js` (~1000 satır) | `js/core.js` · `js/lists.js` · `js/player.js` · `js/views.js` · `js/app.js` |
| Açık tema varsayılan | Gece mavisi varsayılan, turuncu tema menüden |
| Liste yok | Favoriler ❤ · En Çok Dinlenen 🔥 · kendi listelerin |
| Alt oynatıcı tek satır | Albüm kapağı + başlık + ♡ ⏮ ▶ ⏭ 🔀 🔁 + süre çubuğu |
| Yalnız geniş ekran | 390 px telefonda ve 1280 px masaüstünde düzenli |

## Dosyalar

```
index.html            yeni iskelet (üst çubuk, 4 sekme, alt oynatıcı, sayfalar)
style.css             yeni görünüm (iki tema, mobil + masaüstü)
js/core.js            durum, ayarlar, köprü (yerel sunucu) keşfi, arama, akış, indirme
js/lists.js           favoriler, en çok dinlenen, kişisel listeler, dinleme sayacı
js/player.js          tek <audio>, kuyruk, karıştır/tekrar, video katmanı, medya tuşları
js/views.js           dört sekme, arama sonuçları (🎬/♫ İndir, ▶ Aç), liste ekranları
js/app.js             açılış, tema, hesap, ⋮ menüsü
sw.js                 kabuk önbelleği v3.0 dosyalarına güncellendi (v13)
tests/dom-smoke.cjs   jsdom ile 40+ kontrol (gerçek index.html açılır)
tests/app.test.cjs    modül/id/sıra kontrolleri eklendi
tools/e2e.cjs         Electron ile gerçek uçtan uca: ara → indir → çal → ekran görüntüsü
ekranlar/             e2e'nin çektiği 11 ekran görüntüsü
```

## Ölçülen sonuçlar

- `npm test` → **79 geçti, 0 kaldı**
- `node tests/dom-smoke.cjs` → **tüm kontroller geçti** (modüller, 4 sekme, tema, liste oluşturma, favori,
  hesap açma/çıkma, oynatıcı, silme onayı, konsolda hata yok)
- `npx electron tools/e2e.cjs` → gerçek sunucuyla:
  - arama “ezhel” → **12 sonuç**
  - ♫ İndir → **2,2 MB gerçek dosya** kitaplığa eklendi
  - çalma → `paused:false, t:2s / 139s`
  - süre çubuğu → 70 s'ye atladı
  - **konsol hatası: 0**

## Bulunan ve düzeltilen gerçek hatalar

1. `js/core.js` indirmeyi `AidoLibrary.save()` ile yapıyordu; `library.js`'de böyle bir fonksiyon yok
   → **hiçbir indirme çalışmıyordu**. `add({blob})` ile değiştirildi.
2. `js/app.js` hesap alanlarını `me.username` / `err.message === 'user'` sanıyordu; `auth.js`
   `me.u` ve `auth.err.user` döndürüyor → **hesap hataları İngilizce kod olarak görünüyordu**.
3. Tema yalnız `aido.settings.v1`'e yazılıyordu; `icon.js` açılışta `aido.theme` okuyor
   → **tema yenilemede kayboluyordu**. İkisine de yazılıyor.
4. Liste oluşturma `state.tab` atıyor ama sekmeyi çizmiyordu → **yeni liste açılmıyordu**.
5. `js/player.js` var olmayan `nowArt` öğesini arıyordu (ölü kod) → kaldırıldı.
6. Hesap oluşturunca misafir kitaplığı hesaba taşınmıyordu → `adoptGuestLibrary()` bağlandı.

## Kurulum / çalıştırma

```bash
npm start            # http://127.0.0.1:8787  (arama + indirme için yt-dlp gerekir)
npm test             # birim + sunucu testleri
node tests/dom-smoke.cjs
npx electron tools/e2e.cjs   # sunucu açıkken
```

Telefonda: siteyi aç → “Ana ekrana ekle” (PWA, çevrimdışı açılır).


---

# AİDO 3.1 — istenen değişiklikler

## Yapılanlar

| İstek | Yapıldı |
|---|---|
| VİDEOLARIM sekmesi olmasın | Kaldırıldı. Sekmeler: **Ara · MÜZİKLERİM · LİSTELERİM** |
| “MYT” yazan yerde “Ara” yazsın | Sekme adı **Ara**; 🔍 düğmesi de Ara sekmesine götürür |
| AİDO altındaki MYT yazısı kalksın | `#appSub` gizli — yalnız liste içindeyken liste adı görünür |
| 3-4 tema olsun | **4 tema**: Kırmızı-beyaz (varsayılan) · Siyah · Kırmızı · Turuncu. Ayarlardan renk kartıyla seçilir |
| İndirilenler uygulama kapansa da kalsın | IndexedDB + `navigator.storage.persist()`; açılışta kalıcı depolama izni istenir |
| Dosyalara erişim izni + MP3/MP4 ekleme | “Dosya ekle” → telefonun dosya seçicisi; MP3, M4A, MP4, OGG, WAV, FLAC |
| Arama ve Müziklerim ayrı çalışsın | Arama ayrı bir ekran (`#searchView`); MÜZİKLERİM listesi aramadan etkilenmez |
| Daha modern görünüm | Yeni üst çubuk, tema kartları, yuvarlak düğmeler, sade boş durumlar |
| Ayarlarda lisans: “Creator by / Developer by Adnan” | Ayarlar → **Lisans**: `Developer by Adnan`, `Creator by Adnan · © 2026 Adnan Devs` |
| Ekolayzer | **6 bant** (60 Hz – 6 kHz) + bas + 6 ön ayar (Düz, Bas, Vokal, Pop, Rock, Gece) |
| “FAILED” yazısı hiç çıkmasın | İndirme 2 kez sessizce denenir; hata metni yerine “Şu an alınamadı, birazdan tekrar dene” |

## Bulunan ve düzeltilen hatalar

1. **Sayfa (sheet) hiç görünmüyordu**: `.sheet` üzerindeki `animation: fade … both` bitmiş animasyonu
   `opacity:0`'da tutuyordu (e2e ölçümü: `op:"0"`). Animasyon kaldırıldı → `op:"1"`.
2. `js/core.js` indirmede `AidoLibrary.save()` çağırıyordu, `library.js`'de yalnız `add()` var
   → **hiçbir indirme çalışmıyordu** (v3.0'da düzeltildi, burada doğrulandı).
3. Arama kutusu MÜZİKLERİM listesini de süzüyordu → sekmeler birbirinden ayrıldı.
4. Ekolayzer kaydırıcılarında `appearance: slider-vertical` konsola uyarı basıyordu → standart `writing-mode`.

## Ölçülen sonuçlar

- `npm test` → **79 geçti, 0 kaldı**
- `node tests/dom-smoke.cjs` → **tüm kontroller geçti** (3 sekme, 4 tema, ekolayzer 6 bant/6 ön ayar,
  “failed” ve “İndirilemedi” ekranda yok, konsolda hata yok)
- `npx electron tools/e2e.cjs` (gerçek sunucu + gerçek indirme):
  - sekmeler → `Ara|MÜZİKLERİM|LİSTELERİM`
  - arama “ezhel” → 12 sonuç · ♫ İndir → **2,2 MB gerçek dosya**
  - çalma → `paused:false, t:2s / 139s` · süre çubuğu 70 s
  - 4 tema tek tek uygulandı (`light, dark, red, orange`)
  - ekolayzer → 6 bant, ön ayar `bass` kaydedildi
  - **konsol hatası: 0**

## Ekran görüntüleri

`ekranlar/` klasörü: boş ekran, arama, indirme, MÜZİKLERİM, çalma, ayarlar,
4 tema, ekolayzer, listelerim, telefon, masaüstü.


---

# AİDO 3.2 — Mini AI Asistan + Uygulamayı İndir

| İstek | Yapıldı |
|---|---|
| Tobi gibi mini AI, sağ altta küçük yuvarlak, robot logosu | `#btnAssistant` FAB (56px) + robot SVG; renk `var(--accent)` ile **aktif temaya uyumlu** (kırmızı/siyah/turuncu dahil) |
| Uygulama içi sorular hafızasında olsun | `js/assistant.js` — 348 girişlik çevrimdışı bilgi bankası, sohbet ve kullanıcı adı cihazda saklanır (`aido.assistant.v1`) |
| Günlük soruları cevaplasın, 100+ soru | 144 giriş + canlı cevaplar: saat/tarih/gün, hesap makinesi (12×7=84), yüzde, yaş/burç hesabı, genel kültür, telefon ipuçları |
| Kurucusunun Adnan olduğunu söylesin | “Kurucusu kim / kim geliştirdi / developer / creator” soruları → **Adnan** (panel başlığında da yazar) |
| Uygulamayı indirme butonu (masaüstü/Android) | Üst çubuk ⤓ + Ayarlar → Uygulama satırı + asistandaki **Uygulamayı indir** düğmesi. `beforeinstallprompt` hazırsa tek dokunuşla kurar; iOS/Android/masaüstüne özel adım adım yönerge sayfası (`#installSheet`) |

## Ölçülen sonuçlar

- `npm test` → **79/79**
- `node tests/dom-smoke.cjs` → tümü (348 soru, kurucu=Adnan, hesap makinesi, panel açılıp cevap yazar, sohbet hatırlanır, kurulum sayfası açılır)
- `npx electron tools/e2e.cjs` → `asistan-beyin → 144`, kurucu cevabı doğru, **konsol hatası: 0**; ekran görüntüleri `ekranlar/aido-e2e-12-asistan.png`, `13-kurulum.png`

- Güncelleme: Asistan panelindeki Ara/Dosya ekle/Ekolayzer/Uygulamayı indir düğmeleri ve örnek soru çipleri kaldırıldı; bilgi bankasına **204 yeni soru-cevap** eklendi (toplam **348** giriş). Panelde artık yalnızca sohbet ve soru kutusu var.

- Logo düzeltildi: eski nota glifi (kopuk kafalar, yamuk kiriş) kaldırıldı; düzgün ikili nota (♫) geometrisi `icon.js`, `icon.svg` ve PNG üreticisinde (tools/make-icons.cjs) aynı ölçülerle yeniden çizildi. Tüm PNG ikonlar (192/512, maskable, turuncu varyant, apple-touch) yeniden üretildi. Başlığa logo eklendi (`#brandLogo`) ve tema değişimi favicon + başlık logosunu güncelliyor; lisans bölümündeki işaret de aynı logo.
