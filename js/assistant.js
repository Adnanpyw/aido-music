/* AIDO Asistan - mini robot yardimci (sag alt). Cevrimdisi beyin: 150+ soru-cevap + canli bilgiler. */
(() => {
'use strict';
const F = s => String(s||'').replace(/İ/g,'i').replace(/I/g,'ı').toLowerCase()
 .replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/ı/g,'i')
 .replace(/[.,!?;:()"]/g,' ').replace(/\s+/g,' ').trim();
const al = t => F(t).split(' ').filter(Boolean);
const has = (t,ks) => ks.some(k => F(t).includes(F(k)));
const KEY='aido.assistant.v1';
function mem(readOnly){ try{ const v=JSON.parse(localStorage.getItem(KEY)||'{}'); if(readOnly) return v; return v; }catch{ return {}; } }
function saveMem(m){ try{ localStorage.setItem(KEY, JSON.stringify(m)); }catch{} }
function ctx(){
 const now=new Date(); const th=document.documentElement.getAttribute('data-theme')||'light';
 const labels={light:'Kırmızı-beyaz',dark:'Siyah',red:'Kırmızı',orange:'Turuncu'};
 let lib=[]; try{ lib=window.AidoLibrary?window.AidoLibrary.list():[]; }catch{}
 let fav=0; try{ fav=window.AidoLists?window.AidoLists.favorites().length:0; }catch{}
 let eq=null; try{ eq=window.AidoAudioFx?window.AidoAudioFx.read():null; }catch{}
 const cur=(window.AidoCore&&window.AidoCore.state&&window.AidoCore.state.currentItem)||null;
 const ua=navigator.userAgent||''; const plat=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iPhone/iOS':'Bilgisayar';
 const standalone=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||!!navigator.standalone;
 const gun=['Pazar','Pazartesi','Sali','Carsamba','Persembe','Cuma','Cumartesi'][now.getDay()];
 return {now,gun,theme:labels[th]||th,libCount:lib.length,audio:lib.filter(x=>x.kind!=='mp4').length,video:lib.filter(x=>x.kind==='mp4').length,fav,eq,cur,plat,standalone,name:(mem(true)||{}).name||''};
}
const KB=[
["kim kurdu|kurucusu kim|kim yaptı|kimin uygulaması|sahibi kim|geliştirici|developer|creator|yapan kim|kim geliştirdi","AİDO'yu **Adnan** kurdu ve geliştirdi. Uygulamanın içinde de görebilirsin: Ayarlar → Lisans bölümünde “Developer by Adnan · Creator by Adnan” yazıyor."],
["sen kimsin|adın ne|ismin ne|nesin sen|robot musun","Ben AİDO Asistan'ım, sağ alttaki küçük robot. Adnan'ın mini yardımcısıyım; uygulama hakkında sorularını cevaplarım, günlük sorularda da yardımcı olurum."],
["aido nedir|bu uygulama ne|uygulama ne işe yarar","AİDO bir müzik uygulaması: buradan şarkı arayıp dinleyebilir, MP3/MP4 indirebilir, kendi dosyalarını ekleyebilir ve çevrimdışı çalabilirsin."],
["nasılsın|naber|ne yapıyorsun","İyiyim, teşekkürler! Buradayım; şarkı aramak, tema değiştirmek ya da uygulama kurmak istersen söyle, hemen yardımcı olayım."],
["merhaba|selam|günaydın|iyi akşamlar|hey","Merhaba! Ben AİDO Asistan. Ne sormak istersen yaz; şarkı, tema, ekolayzer, kurulum... hepsini cevaplayabilirim."],
["teşekkür|sağol|eyvallah","Rica ederim! Başka bir şey lazım olursa buradayım, sağ alttaki robot düğmesi her zaman benim."],
["görüşürüz|hoşça kal|bay bay","Görüşürüz! İyi dinlemeler. Bir şey lazım olursa robotun burada."],
["yardım|yardim et|ne sorabilirim|neler yapabilirsin","Şunları sorabilirsin: şarkı nasıl indirilir, tema nasıl değişir, ekolayzer nerede, dosyam silinir mi, uygulama telefona nasıl kurulur, kurucusu kim. Günlük sorular da sor: saat kaç, bugün günlerden ne, 12+7 kaç gibi."],
["şaka|komik bir şey|fıkra|güldür beni","Peki: Bir şarkı neden hep nakaratta başlar? Çünkü en güzel yeri baştan söylemek ister! İstersen başka şaka da anlatırım."],
["motive|motivasyon|üzgünüm|canım sıkkın|moralim bozuk","Küçük bir adım bugün büyük bir fark yaratır. Sevdiğin bir şarkıyı aç, derin bir nefes al; gerisi kendiliğinden gelir. İstersen Müziklerim'den favorilerini çalalım."],
["bugün hava nasıl|hava durumu|yağmur var mı","Benim mini beynim canlı hava durumuna bakamıyor; en doğru bilgi telefonunun hava durumu uygulamasında olur. Ama müzik ve uygulama sorularında her zaman buradayım!"],
["şarkı nasıl aranır|şarkı ara|arama nasıl çalışır","Üstteki 🔍 düğmesine ya da aşağıdaki **Ara** sekmesine dokun, şarkı veya sanatçı adını yaz. Sonuçlarda ▶ Aç ile hemen dinlersin."],
["şarkı nasıl indirilir|mp3 nasıl indirilir|indirme nasıl","Ara sekmesinde istediğin şarkının yanındaki **♫ İndir** düğmesine dokun. Dosya cihazına kaydedilir ve **Müziklerim** sekmesinde durur."],
["mp4 nasıl indirilir|video nasıl indirilir","Ara sonuçlarında **🎬 İndir** düğmesiyle videoyu MP4 olarak da kaydedebilirsin; böylece hem sesini hem görüntüsünü izlersin."],
["şarkı nasıl açılır|nasıl çalar|hemen dinlemek","Sonuçlarda **▶ Aç** düğmesine dokunursan şarkı indirmeden akışla çalmaya başlar. Kütüphanedeki şarkıya dokunmak da aynı işi yapar."],
["müziklerim nerede|indirdiklerim nerede|kütüphanem","Alttaki **Müziklerim** sekmesinde. İndirdiklerin ve eklediğin dosyaların hepsi orada durur, uygulamayı kapatsan da silinmez."],
["şarkı silinir mi|dosyalarım silinir mi|uygulamayı kapatsam","Silinmez. Dosyalar cihazında saklanır; uygulama kapansa da Müziklerim'de aynı yerde kalır. Yalnızca sen satırdaki silme düğmesiyle silersen gider."],
["favori nasıl eklenir|favorilere ekle|kalp","Şarkı satırındaki ♡ kalbe dokun ya da alt oynatıcındaki ♡ düğmesini kullan. Favorilerin Listelerim altında toplanır."],
["çalma listesi|playlist|liste nasıl oluşturulur|yeni liste","Listelerim sekmesinden ya da üstteki ✎ düğmesinden **Yeni liste** oluştur. Sonra şarkı menüsünden (⋮) istediğin şarkıyı listeye eklersin."],
["tekrar nasıl|tekrarla|aynı şarkı dönsün","Alt oynatıcındaki 🔁 düğmesine bas. Bir kez basmak listeyi, iki kez basmak aynı şarkıyı tekrarlar."],
["karıştır|shuffle|rastgele çal","Alt oynatıcındaki 🔀 düğmesi karışık çalmayı açar/kapar. Liste sırası bozulmadan rastgele şarkılar çalar."],
["sonraki şarkı|önceki şarkı|ileri geri","Alt oynatıcındaki ⏭ sonraki, ⏮ önceki şarkıya götürür. Telefonunun medya düğmeleri de çalışır."],
["süre çubuğu|ileri sarma|seek|şarkının ortasına","Alt oynatıcının altındaki çubuğu sürükleyerek şarkının istediğin yerine gidersin."],
["ses nasıl açılır|ses seviyesi|volume","Telefonunun ses düğmeleriyle ya da bilgisayarında hoparlör simgesiyle ayarla. Uygulamaya özel ses düğmesi yerine cihaz sesin geçerlidir."],
["kendi dosyamı nasıl eklerim|dosya ekle|telefonumdan şarkı ekle|mp3 ekle","Müziklerim boşken **Dosya ekle** düğmesine, ya da Ayarlar → Kitaplık → **Dosya ekle**ye dokun. Telefonunun dosya seçicisi açılır; MP3, M4A, MP4, OGG, WAV, FLAC ekleyebilirsin."],
["tema nasıl değiştirilir|tema değiştir|renk nasıl değişir|koyu tema|açık tema","Sağ üstteki ⋮ menüsüne dokun: Tema bölümünden 4 renkten birini seçebilirsin — Kırmızı-beyaz, Siyah, Kırmızı, Turuncu. Seçimin hatırlanır."],
["kırmızı beyaz tema|light tema","Kırmızı-beyaz tema varsayılan açık temadır. ⋮ menüsünden Tema kartlarından değiştirebilirsin."],
["siyah tema|dark tema|gece modu","Siyah tema için ⋮ menüsünde Tema bölümünden **Siyah** kartını seç. Göz yormayan koyu görünüm budur."],
["kırmızı tema|mavi tema","**Kırmızı** tema gece mavisi üst bar ve kırmızı vurgularla gelir. ⋮ menüsündeki tema kartlarından seçilir."],
["turuncu tema","**Turuncu** tema koyu zemin üzerine turuncu vurgular kullanır. ⋮ menüsündeki tema kartından seçebilirsin."],
["hangi temadayım|şu anki tema|aktif tema","Şu an aktif teman: **{theme}**. İstediğin zaman ⋮ menüsünden değiştirebilirsin."],
["ekolayzer nerede|ekolayzeri aç|eq nasıl açılır","⋮ menüsünde **Ses → Ekolayzer** satırına dokun. Orada 6 bantlı ekolayzer ve hazır ayarlar var."],
["ekolayzer hazır ayarlar|bas ayarı|vokal ayarı|rock ayarı","Ekolayzerde hazır ayarlar: Düz, Bas, Vokal, Pop, Rock ve Gece. Tek dokunuşla uygulanır; bantları tek tek de oynatabilirsin."],
["bas nasıl artırılır|baslar|bass","Ekolayzeri açıp **Bas** hazır ayarını seç ya da en alttaki Bas kaydırıcısını artır. Ayarın hemen uygulanır ve hatırlanır."],
["uygulamayı indir|uygulamayı kur|telefona kur|telefona nasıl kurarım|telefonuma nasıl kurarım|ana ekrana ekle|masaüstüne kur","Üstteki ⤓ düğmesine dokun: Android'de Chrome **⋮ → Uygulamayı yükle** der, yükleyince AİDO ana ekranda uygulama simgesi olur. iPhone'da Safari **Paylaş → Ana Ekrana Ekle**. Bilgisayarda adres çubuğundaki yükle simgesi masaüstü uygulaması yapar. Buradaki **⤓ Uygulamayı indir** düğmesi de aynı sayfayı açar."],
["uygulama kuruldu mu|kurulu mu|zaten kurulu","Şu an AİDO'yu {standalone} şekilde kullanıyorsun. {standaloneText}"],
["androidde nasıl kurulur|android kurulum|apk|apk indir","Android'de Chrome ile siteyi aç, üstteki ⤓ düğmesine dokun ve **Yükle** de. AİDO ana ekranında uygulama simgesi olarak belirir, mağaza APK'sına gerek yoktur."],
["iphonede nasıl kurulur|ios kurulum|iphone kur","iPhone'da Safari ile siteyi aç, Paylaş simgesine dokunup **Ana Ekrana Ekle** de. AİDO uygulama gibi açılır."],
["bilgisayara nasıl kurulur|pc kurulum|masaüstü uygulama","Bilgisayarda Chrome/Edge ile siteyi aç, üstteki ⤓ düğmesine dokun ya da adres çubuğundaki yükle simgesini kullan. AİDO masaüstünde kendi penceresinde açılır."],
["çevrimdışı|internetsiz|offline|internetim yokken","İndirdiğin şarkılar çevrimdışı çalar. Yeni arama ve indirme için internet gerekir; uygulama kabuğu bir kez açıldıktan sonra çevrimdışı da açılır."],
["hesap nasıl açılır|kayıt ol|üye ol","Sağ üstteki profil simgesine (?) dokun, **Hesap oluştur**a bas, kullanıcı adı ve parola yaz. Hesap bu cihazda kalır."],
["giriş nasıl yapılır|giriş yap|oturum aç","Profil simgesine dokunup kullanıcı adı ve parolanla giriş yapabilirsin. Kitaplığın hesabına özel hale gelir."],
["çıkış nasıl yapılır|oturumu kapat","Profil simgesine dokun, alttaki **Çıkış yap**a bas. Kitaplığın misafir görünümüne döner ama dosyaların silinmez."],
["şifremi unuttum|parolamı unuttum","Bu hesaplar yalnızca bu cihazda saklandığı için parola kurtarma yoktur. Yeni bir hesap açabilir, eski dosyaların misafir kitaplığında kalmaya devam eder."],
["verilerim nerede saklanıyor|verim güvende mi|gizlilik","Her şey bu cihazda saklanır: şarkı dosyaları IndexedDB'de, ayarların bu tarayıcıda. Hesap bilgileri sunucuya gönderilmez."],
["depolama|kaç mb|yer ne kadar|alan dolu","Ayarlar → Kitaplık → **Depolama** satırında kullanılan ve toplam alanı görebilirsin."],
["kalıcı depolama|dosyalar kalıcı mı|silinmesin","AİDO açılışta kalıcı depolama izni ister. Tarayıcı izin verirse dosyaların yer temizliğinde silinmez; vermese bile normalde saklanmaya devam eder."],
["neden şarkı inmiyor|inmiyor|indirme durdu|şarkı açılmıyor","Bir daha denemen yeterli; indirme sessizce iki kez denenir. İnternet bağlantını kontrol edip Ara sekmesinden tekrar deneyebilirsin."],
["video nasıl izlenir|video oynatma|klip izle","MP4 indirdiysen ya da video eklediysen satırına dokun; video katmanı açılır ve görüntüyle izlersin."],
["sözleri|şarkı sözü|lyrics","Ben şarkı sözlerini gösteremiyorum ama aradığın şarkıyı Ara sekmesinde bulup hemen dinleyebilirsin."],
["türkiye nin başkenti|türkiyenin başkenti|başkent neresidir","Türkiye'nin başkenti **Ankara**'dır."],
["en büyük gezegen|en buyuk gezegen|jüpiter","Güneş Sistemi'nin en büyük gezegeni **Jüpiter**'dir."],
["suyun formülü|suyun kimyasal|h2o","Su, iki hidrojen ve bir oksijen atomundan oluşur: **H₂O**."],
["bir yılda kaç gün|yılda kaç gün|bir yıl kaç gün","Normal bir yıl **365 gün**, artık yıl **366 gün** sürer."],
["bir günde kaç saat|günde kaç saat|bir gün kaç saat","Bir gün **24 saat**, bir saat 60 dakika, bir dakika 60 saniyedir."],
["haftada kaç gün|bir hafta kaç gün","Bir hafta **7 gün**dür: Pazartesi'den Pazar'a."],
["ayda kaç hafta|bir ay kaç gün","Bir ay ortalama 30-31 gündür; tam 4 hafta 28 gün yapar, aylar genelde 4 haftadan biraz uzundur."],
["en uzun nehir|en uzun ırmak","Dünyanın en uzun nehri yaklaşık **6.650 km** ile Nil Nehri kabul edilir; Amazon debisi en yüksek nehirdir."],
["en yüksek dağ|everest","Dünyanın en yüksek dağı **Everest**'tir: 8.849 metre."],
["türkiye nin en yüksek dağı|ağrı dağı","Türkiye'nin en yüksek dağı **Ağrı Dağı**'dır: 5.137 metre."],
["ilk insan aya kim gitti|aya ilk kim çıktı|neil armstrong","Ay'a ilk insan **Neil Armstrong** oldu (20 Temmuz 1969)."],
["internet ne zaman bulundu|internet tarihi","İlk başarılı ağ iletişimi 1969'da ARPANET ile oldu; web 1989-1991'de Tim Berners-Lee tarafından geliştirildi."],
["telefon nasıl icat edildi|telefonu kim icat etti","Telefonu Alexander Graham Bell 1876'da patentledi; ilk anlaşılır konuşma denemeleri de o döneme aittir."],
["ampulü kim buldu|ampul kim icat","Pratik lambayı Thomas Edison 1879'da geliştirdi; öncesi denemeler Josef Swan ve başkalarına aittir."],
["uçak ilk uçuş|wright kardeşler","İlk motorlu kontrollü uçuş Wright Kardeşler tarafından 17 Aralık 1903'te yapıldı."],
["yerçekimi|gravite nedir","Yerçekimi, kütleli cisimlerin birbirini çekmesidir. Dünyada bizi yere doğru çeken kuvvettir."],
["ay neden parlar|ay ışığı","Ay kendi ışığını üretmez; Güneş'ten aldığı ışığı yansıttığı için parlar."],
["güneş nedir|güneş bir yıldız mı","Evet, Güneş bir yıldızdır; Dünya'ya en yakın yıldızdır ve sistemimizin merkezindedir."],
["dünya güneşe uzak mı|1 astronomik birim","Dünya ile Güneş arası ortalama uzaklık yaklaşık **150 milyon km**'dir; buna 1 astronomik birim denir."],
["sıcaklık çevirme|celsius|fahrenhayt|derece","0°C su donma, 100°C kaynama noktasıdır. Fahrenheit'te donma 32°F, kaynama 212°F'tir. Dönüşüm: °F = °C×9/5 + 32."],
["kelvin nedir","Kelvin ısı ölçeğinde 0 K, mutlak sıfırdır; -273,15°C'ye eşittir."],
["en hızlı kara hayvanı|çita","En hızlı kara hayvanı **çita**dır; kısa mesafede saatte yaklaşık 100 km'yi bulabilir."],
["en büyük okyanus|pasifik","En büyük okyanus **Pasifik Okyanusu**'dur."],
["en kalabalık ülke|nüfus","Nüfusça en kalabalık ülke güncel sıralamalarda **Hindistan** öne çıkar; ikinci sırada Çin vardır."],
["türkiye nüfusu|kaç milyon kişi","Türkiye'nin nüfusu son resmi sayımlarda yaklaşık **85 milyon** civarındadır; güncel sayı için TÜİK'e bakmak en doğrusudur."],
["istanbul kaç nüfus","İstanbul'un nüfusu yaklaşık **16 milyon** civarındadır; Türkiye'nin en kalabalık şehridir."],
["para birimi|türkiye para birimi|euro nedir|dolar nedir","Türkiye'nin para birimi **Türk lirası (TL)**'dir. Dolar ve euro'daki günlük kur canlı değiştiği için en güncel bilgiyi bankan ya da döviz uygulaman verir."],
["altın fiyatı|gram altın kaç lira","Altın fiyatı anlık değişir, benim mini beynim canlı fiyat veremez. Güncel gram altın için bankacılık/döviz uygulamasına bakmanı öneririm."],
["namaz vakitleri|ezan kaçta","Namaz vakitleri şehir ve tarihe göre değişir; bulunduğun şehrin müftülük takvimine ya da telefonundaki namaz uygulamasına bakmak en doğrusudur."],
["iftar kaçta|sahur kaçta","İftar ve sahur saatleri şehre ve güne göre değişir; Diyanet takvimine bakmanı öneririm."],
["bugün hangi takvim|kaçıncı gün","Bugün yılın **{dayOfYear}**. günündesin."],
["kaç yaşındayım|hesapla yaş","Doğum yılını söyle, sana hesaplayayım. Örneğin: “2005 doğumluyum” de yeter."],
["doğum günüm|burcum|burcum ne","Doğum tarihini yaz, burcunu söyleyeyim."],
["zaman farkı|saat farkı","Şehirleri yaz, farkı hesaplayayım; ama yaz saati uygulamaları ülkelere göre değişebildiği için sonucu yaklaşık kabul et."],
["pil tasarrufu|şarj nasıl uzun gider|telefon şarjı","Ekran parlaklığını kıs, arka planda çalışan uygulamaları kapat, koyu temayı seç ve gerekmedikçe konum/Wi-Fi'yi açık tutma. AİDO'da koyu tema da pil dostudur."],
["internet yavaş|wifi yavaş|bağlantı yavaş","Modeme yakın ol, arka planda indirme varsa durdur, telefonu yeniden başlatmayı dene. Sorun sürerse sağlayıcına bakmak gerekir."],
["ekran görüntüsü nasıl alınır android|ss alma android","Android'de genelde **Güç + Ses Kısma** tuşlarına aynı anda basılır. Bazı telefonlarda bildirim panelinde Ekran Görüntüsü düğmesi de vardır."],
["ekran görüntüsü nasıl alınır iphone|ss alma ios","iPhone'da **Yan düğme + Ses Açma**ya aynı anda bas ve bırak. Yüz ID'li modellerde budur."],
["bluetooth kulaklık|kulaklık bağlanmıyor","Kulaklığın şarjlı ve eşleme modunda olduğundan emin ol; telefonunda Bluetooth'u açıp Ayarlar'dan cihazı seç. Eski eşleşmeyi silip tekrar denemek de işe yarar."],
["uçak modu nedir|uçak modu ne yapar","Uçak modu tüm kablosuz bağlantıları kapatır: arama, Wi-Fi ve hücresel kesilir. Uçuşta zorunludur; AİDO'da indirdiğin şarkılar yine çalar."],
["güvenli mod|telefon kilitlendi","Telefonun güç düğmesine uzun bas, kapatma seçeneği çıkınca basılı tutarak **Güvenli moda yeniden başlat**ı seçebilirsin."],
["telefon kasıyor|telefon yavaş|uygulamalar donuyor","Kullanılmayan uygulamaları kapat, depolama alanını boşalt ve telefonunu yeniden başlat. Çok eski bir cihazda uygulama güncellemesi de hızı etkiler."],
["mp3 nedir","MP3, ses dosyalarını sıkıştıran popüler bir ses biçimidir. Küçük boyutuna rağmen müzik için yeterince kalitelidir."],
["mp4 nedir","MP4 hem ses hem görüntü taşıyabilen bir dosya biçimidir. AİDO'da MP4 indirirsen videoyu da izleyebilirsin."],
["m4a nedir","M4A genellikle AAC ses taşıyan bir Apple ses biçimidir; MP3'e yakın kalitede ve boyuttadır."],
["wav nedir","WAV sıkıştırılmamış ses biçimidir; dosya büyük olur ama kalite kaybı yoktur."],
["bitrate nedir|kbps ne demek","Bitrate, sesin saniyede ne kadar veri kullandığını gösterir (kbps). Yüksek bitrate genelde daha iyi kalite ama daha büyük dosya demektir."],
["playlist nedir|çalma listesi ne","Çalma listesi, sevdiğin şarkıları sıraya soktuğun kişisel listesidir. AİDO'da Listelerim sekmesinden oluşturursun."],
["bpm nedir|tempo ne demek","BPM, dakikadaki vuruş sayısıdır ve şarkının hızını gösterir. 120 BPM orta-hızlı kabul edilir."],
["nota nedir|müzik notaları","Nota, sesin inceliğini/kalınlığını ve süresini gösteren işarettir. Do-Re-Mi-Fa-Sol-La-Si en bilinen sıralamadır."],
["rap nedir|hiphop nedir","Rap, ritim üzerine sözlerin hızla söylendiği müzik biçimidir; hiphop kültürünün ana unsurlarından biridir."],
["rock müzik|rock nedir","Rock, elektrik gitar ağırlıklı, enerjik bir popüler müzik türüdür; blues ve rock'n'roll'dan doğmuştur."],
["pop müzik|pop nedir","Pop, geniş kitlelere hitap eden, kolay akılda kalan melodilere sahip popüler müzik türüdür."],
["arabesk nedir","Arabesk, Türk halk müziği ve Batı müziğinin karışımından doğan, duygusal sözleriyle bilinen türdür."],
["halay|türkü nedir","Türkü, Anadolu'nun anonim halk ezgileridir; halay ise bu ezgilerle oynanan davul-zurna oyunudur."],
["konser nedir|canlı müzik","Konser, sanatçının seyirci önünde canlı icra ettiği gösteridir. AİDO'daki “Live” kayıtlar konser performanslarıdır."],
["albüm nedir|single nedir|ep nedir","Albüm uzun bir şarkı koleksiyonu, single tek şarkılık yayın, EP ise albümden kısa mini koleksiyondur."],
["karaoke nedir","Karaoke, şarkının sözleri ekranda akarken eşlik edildiği söyleme biçimidir; arkada vokal genelde yoktur ya da kısıktır."],
["remix nedir|cover nedir","Remix var olan şarkının yeniden düzenlenmiş sürümüdür; cover ise başka bir sanatçının şarkısını yeniden yorumlamaktır."],
["sana bir şarkı öner|şarkı öner|ne dinleyeyim","Ruh haline göre değişir: enerji istersen hızlı şarkılar, sakinlik istersen yavaşları aç. Müziklerim'de favorilerin varsa en çok dinlenenler listesinden başlamanı öneririm."],
["kaç şarkım var|kütüphanemde kaç|şarkı sayım","Kütüphanende şu an **{libCount}** dosya var: {audio} ses, {video} video."],
["kaç favorim var|favori sayısı","Şu an **{fav}** favori şarkın var. Kalp işaretlediklerin Listelerim'de toplanır."],
["şu an ne çalıyor|çalmakta olan|hangi şarkı çalıyor","Şu an çalan: **{cur}**. Alt oynatıcının başlığı da her zaman doğru şarkıyı gösterir."],
["hangi cihazdayım|telefon mu bilgisayar mı|platformun ne","Şu an **{plat}** üzerinden kullanıyorsun. {standaloneText}"],
["asistan nasıl çalışır|sen gerçek ai misin|chatgpt misin","Ben AİDO içinde çalışan mini bir asistanıyım. İnternet gerektirmeden, cihazındaki bilgilerle cevap veririm; büyük dil modellerinden farklı olarak tamamen uygulama içinde çalışırım."],
["türkçe biliyor musun|ingilizce konuşur musun|english","Evet, Türkçe soruları anlıyorum ve Türkçe cevap veririm. İngilizce kısa soruları da çoğu zaman anlarım."],
["adını değiştir|robotun adı|asistan adı","Benim adım **AİDO Asistan**. İstersen bana adınla hitap edebilirim; adını yazarsan bir dahaki sefere seni adınla selamlarım."],
["benim adım|adım ne|adımı hatırlıyor musun","Adını her zaman hatırlayamam ama bana yazarsan bu cihazda saklarım."],
["kaç yaşındasın|senin yaşın|ne zaman kuruldu","Ben AİDO ile birlikte geldim; yaşım uygulama sürümü kadar. Kurucum **Adnan**."],
["abone|premium|ücretli mi|para istiyor mu","AİDO bu hâliyle ücretli abonelik istemez; site üzerinden ücretsiz kullanılır."],
["reklam var mı|reklamsız mı","AİDO reklamsız tasarlandı; araya reklam girmez."],
["uygulama güvenli mi|virüs mü","Siteyi yalnızca resmi adresten (adnanpyw.github.io/aido-music) kullan. Tarayıcıda çalışan PWA olduğu için mağaza APK'sı gerekmez."],
["güncelleme|yeni sürüm|güncel mi","Siteyi yenilediğinde güncel sürüm gelir. Service worker kabuğu otomatik tazeler; takılırsa sayfayı bir kez yenile."],
["klavyede kısayollar|kısayollar|space tuşu","Bilgisayarda boşluk genelde oynat/duraklat yapar. Tam kısayol listesi bu sürümde sınırlıdır; dokunmatik kontroller her cihazda çalışır."],
["tam ekran|fullscreen","Video katmanında tam ekran düğmesini kullanabilirsin. Uygulama olarak açıldığında AİDO zaten kendi penceresinde çalışır."],
["uyku zamanlayıcı|şarkı sonunda durdur|timer","Bu sürümde uyku zamanlayıcısı yok; ama oynatma listesi bitince çalma durur. İstersen bunu sıradaki geliştirmelere ekleyebilirim."],
["gizli şarkı|özel şarkı|gizli mod","Dosyaların yalnızca bu cihazın AİDO kitaplığında görünür. Herkese açık bir sunucuya yüklenmezler."],
["başka dil|dil değiştir|language","Arayüz Türkçe; telefonunun sistem dili uygulamayı etkilemez."],
["destek|iletişim|yardım hattı|şikayet","Bana buradan sorabilirsin. Geliştirici **Adnan**; projenin GitHub sayfasından da ulaşılabilir: github.com/Adnanpyw/aido-music"],
["github|açık kaynak|kaynak kodu","Proje GitHub'da: **github.com/Adnanpyw/aido-music** adresinde açık durur."],
["uygulamayı paylaş|paylaş|arkadaşıma gönder","Tarayıcının paylaş menüsünden ya da adresi kopyalayarak gönderebilirsin: https://adnanpyw.github.io/aido-music/"],
["qr kod|qr ile aç","Adresi yazan bir QR kendin oluşturabilirsin; site adresi kısadır: adnanpyw.github.io/aido-music"],
["hava|yağmur|sıcak mı|soğuk mu","Canlı hava durumuna bakamıyorum; telefonunun hava durumu uygulamasından güncel bilgiyi alırsın."],
["dolar kaç lira|euro kaç lira|kur kaç","Kurlar anlık değişir, bende canlı veri yok. Banka ya da döviz uygulamasından bakmanı öneririm."],
["maç sonucu|skor|bugün maç var mı","Canlı skor takip edemiyorum. Spor uygulamalarından güncel sonucu alırsın."],
["haberler|gündem|son dakika","Güncel haber akışına bakamıyorum; haber uygulamalarından son gelişmeleri takip edebilirsin. Ben uygulama ve genel bilgi sorularında uzmanım."],
["yol tarifi|navigasyon|nasıl giderim","Konum bilgisi kullanamıyorum; harita uygulamasından yol tarifini almanı öneririm."],
["film öner|dizi öner|ne izleyeyim","Ruh hâline bağlı: hızlı tempolu aksiyon ya da sakin bir drama. İstersen müzik tarafında sana çalma listesi fikri de verebilirim."],
["kitap öner|ne okuyayım","Kısa bir hikâyeyle başlamak istersen günlük hayatın içinden öyküler iyi gelir. Konu söylersen sana tür öneririm."],
["spor yapmak|egzersiz öner|kilo vermek","Günde 20-30 dakika yürüyüş iyi bir başlangıçtır. Düzenli uyku ve dengeli beslenme de önemlidir; özel sağlık durumunda doktora danış."],
["su içmek|günde kaç litre su","Genelde günde yaklaşık 2 litre su önerilir; sıcak havada ve sporda daha fazlası gerekir."],
["uyku kaç saat|kaç saat uyumalıyım","Yetişkinler için genelde 7-9 saat uyku önerilir. Düzenli saatler uykuyu kaliteli yapar."],
["ders çalışmak|konu anlat|matematik sorusu","Sorunu yaz, elimden geldiğince anlatayım. Basit hesapları doğrudan yapabilirim: örneğin “15 çarpı 6 kaç?” de."],
["ingilizce kelime|kelime öğren|translate","Kelimeyi yaz, anlamını ve kısa örnek cümleyi vereyim."],
];
KB.push(
["şarkıyı tekrar nasıl açarım|aynı şarkıya geri dön|baştan başlat","Şarkıyı başa almak için süre çubuğunu en başa sürükle ya da önceki şarkı düğmesine bas."],
["şarkıyı durdurma|müziği durdur|duraklat nasıl","Alt oynatıcındaki ▶/❚❚ düğmesi çalmayı durdurur ve devam ettirir."],
["iki şarkıyı arka arkaya|kuyruk nasıl oluşur|sıradaki şarkılar","Sıra, Müziklerim veya listenin sırasına göre oluşur. Bir şarkıya dokunduğunda sonrakiler onun arkasından gelir."],
["listeden şarkı çıkar|listeden sil|listedeki şarkıyı kaldır","Şarkının ⋮ menüsünden listeden çıkarma seçeneğini kullan. Dosyanın kendisi Müziklerim'de kalmaya devam eder."],
["şarkıyı başka listeye taşı|listeye ekle nasıl|şarkı menüsü nedir","Şarkı satırındaki ⋮ düğmesi menüyü açar; oradan favorilere ekleyebilir, listeye taşıyabilir ve silebilirsin."],
["en çok dinlenenler nerede|en popüler şarkılarım|çok dinlediklerim","Listelerim sekmesindeki **En Çok Dinlenen** bölümünde en sık çaldığın şarkılar toplanır."],
["favorilerim nerede|favori listem|kalplilerim","Listelerim sekmesinin üstündeki **Favoriler** bölümünde kalp verdiğin şarkılar durur."],
["kendi listelerim nerede|kişisel listelerim","Listelerim sekmesinde oluşturduğun listeler kendi adlarıyla sıralanır."],
["dinleme sayacı|kaç kez dinledim|dinlenme sayısı","Her şarkının altında dinlenme sayısı görünür. En Çok Dinlenen listesi de bu sayaçtan oluşur."],
["son çalınan|en son dinlediğim|kaldığım yerden devam","AİDO son çaldığın şarkıyı hatırlar; uygulamayı yeniden açtığında alt oynatıcıda hazır durur."],
["şarkı kapağı|kapak resmi|albüm görseli","Şarkılar için kapak görseli yoksa ♪ simgesi görünür. Başlık ve sanatçı adı her satırda yazar."],
["sanatçıya göre sırala|şarkıcı adıyla ara|sanatçı adı","Ara sekmesine sanatçının adını yazman yeterli. Ayrıca sonuç kartında sanatçı adı başlığın altında görünür."],
["aynı şarkıyı iki kez indirmek|tekrar indirme|zaten indirilmiş","Aynı kayıt zaten kitaplığındaysa tekrar eklenmez; Müziklerim'de tek kopya olarak kalır."],
["indirme hızı|neden yavaş iniyor|indirme uzun sürüyor","Hız internetine ve şarkının uzunluğuna bağlıdır. Bağlantıyı güçlendirirsen indirme de hızlanır."],
["ses kalitesi nasıl|en iyi kalite|yüksek kalite mp3","İndirilen ses, kaynağın sunduğu en iyi ses izinden alınır. Kulaklığında farkı daha net duyarsın."],
["bilgisayardan dosya ekleme|pc den mp3 ekle|windows dan şarkı at","Ayarlar → Kitaplık → Dosya ekle ile bilgisayarından MP3/MP4 seçebilirsin. Sürükle-bırak yerine dosya seçici açılır."],
["telefondan toplu ekleme|birden çok dosya ekle|hepsini ekle","Dosya seçicide birden çok dosya seçebilirsin; AİDO hepsini tek tek kitaplığına ekler."],
["hangi dosyalar desteklenir|desteklenen biçimler|mp3 mp4 dışında","MP3, M4A, MP4, OGG, WAV, FLAC ve WebM ses/video dosyaları desteklenir."],
["dosya çok büyük|büyük dosya eklenir mi|boyutu sınırı","Büyük dosyalar eklenebilir; ancak cihaz depolaması dolarsa tarayıcı yer istemeye başlar. Depolama satırından doluluk durumunu görebilirsin."],
["uygulama açılmıyor|site açılmıyor|beyaz ekran","Sayfayı yenilemeyi dene. Sorun sürerse tarayıcı önbelleğini temizleyip siteyi yeniden aç; kitaplığın cihazında durmaya devam eder."],
["tarayıcı destekler mi|hangi tarayıcı|safari de çalışır mı","Güncel Chrome, Edge, Firefox ve Safari desteklenir. En iyi deneyim güncel Chrome'dadır."],
["eski telefonda çalışır mı|düşük donanım|eski cihaz","AİDO hafif bir web uygulamasıdır; mütevazı cihazlarda da çalışacak şekilde tasarlandı. Çok eski tarayıcılarda bazı görünüm farkları olabilir."],
["bildirim izni|bildirimler|bildirim gelir mi","AİDO bildirim izni istemez; sana gereksiz bildirim göndermez."],
["konum izni|konum bilgisi|nerede olduğumu bilir mi","Hayır, konum izni istenmez ve konumun kullanılmaz."],
["mikrofon izni|mikrofon|ses kaydı","Mikrofon izni istenmez. Asistan yazıyla konuşur."],
["kamera izni|kamera|fotoğraf çekme","Kamera izni istenmez."],
["çerezler|cookies|tarayıcı verisi","Ayarların bu cihazda saklanır. Verilerini silmek istersen tarayıcının site verileri bölümünden AİDO verisini temizleyebilirsin."],
["verileri sıfırla|uygulamayı sıfırla|her şeyi sil|fabrika ayarı","Tarayıcı ayarlarından bu sitenin verilerini temizlersen kitaplık ve ayarlar sıfırlanır. Önce önemli şarkılarını yedeklemeni öneririm."],
["yedekleme|şarkılarımı yedekle|başka telefona taşıma","Dosyaların bu cihazda durur. Başka cihaza taşımak için dosyaları o cihazdan yeniden eklemen gerekir; istersen bunu geliştirebiliriz."],
["iki hesap|arkadaşımla aynı hesap|hesap paylaş","Her cihaz kendi hesabını tutar. Aynı hesap adı iki cihazda ayrı ayrı kullanılabilir ama dosyalar cihazlar arasında senkronize olmaz."],
["misafir olarak kullan|hesapsız|giriş yapmadan","Evet, hesapsız da kullanabilirsin. İndirdiklerin misafir kitaplığında saklanır; sonra hesap açarsan onlar hesabına taşınır."],
["şarkı adı yanlış|başlık yanlış|yanlış isim","Şarkı adları kaynaktan gelir. İstersen satır menüsünden düzenleme özelliğini sonraki sürümlere ekleyebiliriz."],
["uzun şarkılar|uzun video|kayıt süresi sınırı","Uzun kayıtlar da eklenebilir ve çalınır; süre sınırı yoktur, yalnızca cihaz depolaması belirleyicidir."],
["müzik listesi nasıl paylaşılır|listemi gönder|listeyi paylaş","Bu sürümde liste paylaşımı yoktur. İstersen geliştirme sırasında ekleyebiliriz."],
["yeni özellik isteği|şunu da ekle|önerim var","Önerini buraya yaz, Adnan'a iletmek için not alırım. En çok istenenler sürüm güncellemesinde yer bulur."],
["uygulama adı neden aido|AİDO ne demek|aido açılımı","AİDO, Adnan'ın müzik uygulaması markasıdır; adı cihazda “AİDO — Müzik” olarak görünür."],
["sürüm kaç|hangi sürüm|güncel sürüm kaç","Bu sürüm AİDO 3.2'dir: mini AI asistan ve uygulama kurulum düğmesiyle gelir."],
["tema robotun rengini etkiler mi|robot temaya uyuyor mu","Evet! Robot düğmesi aktif temanın vurgu rengini alır: kırmızı-beyazda ve siyahta kırmızı, turuncuda turuncu görünür."],
["robotu kapat|asistanı kapat|robotu gizle","Panele açıksa ✕ düğmesine bas. Robot düğmesi her zaman sağ altta durur ama sohbeti kapatabilirsin."],
["sesi kapatma|sessiz mod|müziği sessize al","Oynatıcıyı duraklat ya da telefonunu sessize al; AİDO cihaz sesine uyar."]
);
KB.push(
["pirinç nasıl pişirilir|pilav ölçüsü|pirinç su oranı","Genel ölçü: 1 su bardağı pirince 1,5 su bardağı sıcak su. Pirinci yıkayıp 20 dakika tuzlu suda bekletirsen taneler daha güzel ayrılır."],
["bulgur pilavı ölçü|bulgur su oranı","1 ölçü bulgura yaklaşık 2 ölçü sıcak su iyi gelir. Kısık ateşte 12-15 dakika demlemeye bırak."],
["makarna nasıl haşlanır|makarna süresi","Bol tuzlu kaynayan suda makarnayı paket süresinden 1 dakika az haşla; sosun içinde tamamlasın (al dente)."],
["yumurta kaç dakikada haşlanır|katı yumurta|rafadan yumurta","Kaynar suda rafadan için 5-6, orta kıvam için 8, katı için 10-11 dakika yeter. Sonra soğuk suya al."],
["çay nasıl demlenir|çay demleme","Demliğe taze su koyup kaynat, üzerine çay atıp 10-12 dakika kısıkta demle. Acı olursa demleme süresini kısalt."],
["türk kahvesi nasıl yapılır|kahve ölçüsü","Cezvede fincan başına 1 tatlı kaşığı kahve, isteğe göre şeker ve su. Kısık ateşte karıştırarak pişirip köpüğü bölüştür."],
["ekmek hamuru|maya nasıl çalışır|hamur mayalama","Ilık su (yaklaşık 40°C) mayayı uyandırır. Hamuru 1 saat kadar ılık ortamda mayala; iki katına çıkması yeter."],
["soğan doğrar ken göz yanması|ağlamamak için soğan","Soğanı soğuk suda bekletmek ya da keskin bıçakla hızlı kesmek göz yanmasını azaltır."],
["tavuk marine|tavuk terbiyesi","Yoğurt, yağ, baharat ve biraz limonla en az 1 saat marine etmek eti yumuşatır."],
["et nasıl yumuşar|suyu kaçan et|sert et pişirme","Eti oda sıcaklığında bekletip yüksek ısıda mühürle; iç sıcaklığa bakarak pişir pişirirsen sertleşmez. Uzun pişirme de lifleri yumuşatır."],
["deterjan ölçüsü|çamaşır makinesi deterjanı","Genel kullanım için yarım kapak yeterlidir; fazla deterjan kalıntı ve koku yapar."],
["beyaz çamaşır|beyazlar nasıl beyaz kalır|çamaşır beyazlatma","Beyazları renkliyle yıkama; ayda bir oksijenli ağartıcı içeren program beyazlığı korur."],
["ütü ısısı ayarı|gömlek ütü sıcaklığı","Pamuk yüksek (200°C), keten yüksek, ipek düşük (110°C), yün orta (150°C) ayarında ütülenir."],
["evde kireç çözme|musluk kireci|su lekesi temizliği","Sirke ve suyu bire bir karıştırıp bezle sil, sonra durula. Kireçli bölgede çok bekletme, yüzeye zarar verebilir."],
["cam temizleme|ayna parlatma|cam lekesi","Su ve az miktarda bulaşık deterjanı en iyisi; mikrofiber bez iz bırakmaz. Gazete kâğıdı da eskiden parlatma için kullanılırdı."],
["su tasarrufu evde|su faturası düşürme|musluk damlatıyor","Damlayan musluğu tamir etmek günde litrelerce su kurtarır. Diş fırçalarken musluğu kapatmak klasik ama etkilidir."],
["elektrik faturası düşürme|elektrik tasarrufu","LED ampul, standby tüketimini sıfırlamak ve çamaşırları tam doluyken çalıştırmak faturayı belirgin azaltır."],
["doğalgaz tasarrufu|kombi ayarı kaçta olmalı","Kombi su sıcaklığını 50-60°C tutmak çoğu ev için yeterlidir. Termostatı 1 derece düşürmek bile tasarruf sağlar."],
["yolculuk hazırlığı|tatile giderken evde ne yapılır","Buzdolabındaki çabuk bozulanları tüket, fişleri çek, pencereleri kapat ve komşuna haber ver."],
["bavul hazırlama|seyahat listesi","Temel liste: kimlik, kartlar, şarj aleti, ilaçlar, hava durumuna uygun kıyafet ve küçük bir ilk yardım çantası."],
["pasaport nasıl alınır|pasaport başvurusu","Nüfus müdürlüğünden randevu alıp gerekli belgeler ve harç dekontuyla başvurursun. Detaylar güncel olarak NVI sitesinde olur."],
["ehliyet yenileme|ehliyet nasıl yenilenir","Sürücü belgeni yenilemek için sağlık raporu ve harç ödemesiyle nüfus müdürlüğüne başvurulur."],
["vergi nasıl ödenir|trafik cezası ödeme","Cezanı bankacılık uygulamalarından plakanla sorgulayıp ödeyebilirsin. Erken ödeme indirimi genelde mevcuttur."],
["yükseköğretim|üniversite sınavı ne zaman|yks tarihi","YKS tarihi her yıl ÖSYM tarafından duyurulur; kesin tarih için ÖSYM takvimine bakmanı öneririm."],
["scholarship|burs nasıl bulunur|kredi burs başvurusu","KYK burs ve kredi başvuruları Gençlik ve Spor Bakanlığı duyuru takviminden yapılır."],
["cv nasıl hazırlanır|özgeçmiş hazırlama|iş başvurusu cv","CV'de kısa özet, deneyimlerin, becerilerin ve iletişim bilgilerin olsun. Bir sayfayı geçmemek genelde en iyisidir."],
["mülakat soruları|iş görüşmesinde ne sorulur","Sık sorulanlar: kendini anlat, neden bu iş, güçlü yönlerin. Cevapları kısa ve somut örneklerle prova et."],
["kredi kartı borcu|taksit hesabı|asgari ödeme","Asgari ödeme borcun tamamı değil, o ay içinde ödenmesi gereken en az tutardır. Faizden kaçınmak için mümkünse tamamını öde."],
["faiz hesabı|bileşik faiz|yatırım getirisi","Basit faizde kazanç anaparaya göre hesaplanır. Bileşik faizde kazanç da kazandıkça artar; küçük düzenli birikimler uzun vadede fark yaratır."],
["bütçe nasıl yapılır|para biriktirme|aylık bütçe","Gelirini 3'e böl: zorunlu gider, istekler, birikim. Ay başında birikimi hesaba atmak en kolay düzendir."],
["quit smoking|sigarayı bırakma|sigara bırakma yolları","Bırakma tarihi belirle, çevreni bilgilendir ve tetikleyicilerden kaçın. Zor gelirse destek hatları ve doktorundan yardım almaktan çekinme."],
["uyku düzeni|uykuya dalamıyorum|gece uyuyamıyorum","Yatmadan 1 saat önce ekranı bırak, odayı karanlık ve serin tut, aynı saatte yatıp kalk. Kahveyi öğleden sonra içme."],
["imtihan kaygısı|sınav stresi|stresle başa çıkma","Küçük parçalara bölerek çalışmak ve prova denemeleri stresi azaltır. Derin nefes ve kısa yürüyüşler de işe yarar."],
["ingilizce pratik|dil öğrenme ipuçları|yabancı dil öğrenmek","Her gün 15 dakika dinleme + konuşma pratiği, kelimeleri cümle içinde öğrenmekten daha kalıcıdır."],
["klavye kısayolu whatsapp|mesajlaşma ipuçları","WhatsApp'ta kalın için *kelime*, italik için _kelime_, üstü çizili için ~kelime~ yazabilirsin."],
["gmail ipuçları|eposta kısayolu|mail düzenleme","Gmail'de etiketler ve arama operatörleri (from:, has:attachment) kutunu hızlı düzenler."],
["excel formülü|toplam alma|sum fonksiyonu","Excel'de =TOPLA(A1:A10) ya da İngilizce =SUM(A1:A10) aralığı toplar. Ortalama için =ORTALAMA / =AVERAGE kullanılır."],
["word sayfa numarası|word de numara ekleme","Ekle → Sayfa Numarası menüsünden altbilgiye sayı ekleyebilirsin. Kapak sayfasında görünmesini istemezsen “Farklı ilk sayfa”yı işaretle."]
);
const CAPITALS=[["Fransa","Paris"],["Almanya","Berlin"],["İtalya","Roma"],["İspanya","Madrid"],["İngiltere","Londra"],["Amerika Birleşik Devletleri","Washington DC"],["Japonya","Tokyo"],["Çin","Pekin"],["Rusya","Moskova"],["Kanada","Ottawa"],["Avustralya","Kanberra"],["Brezilya","Brasilia"],["Mısır","Kahire"],["Yunanistan","Atina"],["Portekiz","Lizbon"],["Hollanda","Amsterdam"],["İsviçre","Bern"],["Avusturya","Viyana"],["Polonya","Varşova"],["İsveç","Stockholm"],["Norveç","Oslo"],["Finlandiya","Helsinki"],["Danimarka","Kopenhag"],["İzlanda","Reykjavik"]];
CAPITALS.forEach(([c,cap])=>KB.push([c+" başkenti|"+c+" nin başkenti|"+c+"nin başkenti", cap+" **"+c+"**'nın başkentidir."]));
const ELEMENTS=[["hidrojen","H"],["helyum","He"],["oksijen","O"],["karbon","C"],["azot","N"],["demir","Fe"],["bakır","Cu"],["altın","Au"],["gümüş","Ag"],["çinko","Zn"],["kalay","Sn"],["kurşun","Pb"],["sodyum","Na"],["potasyum","K"],["kalsiyum","Ca"],["alüminyum","Al"]];
ELEMENTS.forEach(([n,s])=>KB.push([n+" simgesi|"+n+" sembolü|"+s+" elementi|"+s+" ne demek", n.charAt(0).toUpperCase()+n.slice(1)+" elementinin simgesi **"+s+"**'dir."]));
const WORDS=[["hello","merhaba"],["good morning","günaydın"],["thank you","teşekkürler"],["goodbye","hoşça kal"],["please","lütfen"],["yes","evet"],["no","hayır"],["love","sevgi / aşk"],["music","müzik"],["song","şarkı"],["friend","arkadaş"],["water","su"],["food","yemek"],["book","kitap"],["house","ev"],["car","araba"],["good night","iyi geceler"],["welcome","hoş geldin"],["sorry","özür dilerim"],["help","yardım"]];
WORDS.forEach(([en,tr])=>KB.push([en+" ne demek|"+en+" anlamı|"+tr+" ingilizcesi|"+tr+" ingilizce", "İngilizce **"+en+"** = Türkçe **"+tr+"**."]));
const PLATES=[["İstanbul","34"],["Ankara","06"],["İzmir","35"],["Bursa","16"],["Antalya","07"],["Konya","42"],["Adana","01"],["Gaziantep","27"],["Trabzon","61"],["Eskişehir","26"],["Samsun","55"],["Diyarbakır","21"]];
PLATES.forEach(([city,code])=>KB.push([city+" plaka kodu|"+city+" plaka numarası|"+city+" araç kodu", "**"+city+"**'ın plaka kodu **"+code+"**'dır."]));
const PLANETS=[["Merkür","Güneş'e en yakın ve en küçük gezegendir; bir yılı yaklaşık 88 gündür."],["Venüs","Venüs en sıcak gezegendir; yoğun atmosferi ısıyı hapseder. Akşam yıldızı olarak görünür."],["Dünya","Dünya üzerinde yaşam bilinen tek gezegendir; atmosferi ve sıvı suyu vardır."],["Mars","Mars kızıl gezegendir; kızıllığı demir oksidinden (pas) gelir. En büyük yanardağı Olympus Mons oradadır."],["Jüpiter","Jüpiter en büyük gezegendir; Büyük Kırmızı Leke dev bir fırtınadır."],["Satürn","Satürnün ünü buz ve kaya halkalarındandır; yoğunluğu sudan düşüktür."],["Uranüs","Uranüs yan yatmış gibi döner; metan atmosferi ona turkuaz rengi verir."],["Neptün","Neptün en uzak gezegendir; çok hızlı rüzgârlarıyla bilinir."]];
PLANETS.forEach(([n,f])=>KB.push([n+" hakkında|"+n+" gezegeni|"+n+" nedir", f]));
const MONTHS=[["ocak",31],["şubat",28],["mart",31],["nisan",30],["mayıs",31],["haziran",30],["temmuz",31],["ağustos",31],["eylül",30],["ekim",31],["kasım",30],["aralık",31]];
MONTHS.forEach(([m,d])=>KB.push([m+" ayı kaç gün|"+m+" kaç gün sürer", capitalize(m)+" ayı normalde **"+d+" gün**dür"+(m==="şubat"?" (artık yılda 29).":".")]));
function capitalize(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
const SEASONS=[["ilkbahar","Mart, Nisan, Mayıs"],["yaz mevsimi","Haziran, Temmuz, Ağustos"],["sonbahar","Eylül, Ekim, Kasım"],["kış mevsimi","Aralık, Ocak, Şubat"]];
SEASONS.forEach(([s,months])=>KB.push([s+" ayları|"+s+" hangi aylar", s.charAt(0).toUpperCase()+s.slice(1)+" ayları: **"+months+"**."]));
KB.push(
["saniyenin buharı|3 hal|maddenin halleri","Maddenin başlıca üç hâli katı, sıvı ve gazdır. Su örneğin buz (katı), su (sıvı), buhar (gaz) olur."],
["buz neden yüzer|buzun yoğunluğu","Su donunca genişler ve yoğunluğu azalır; bu yüzden buz suyun üzerinde yüzer."],
["kaynama sıcaklığı|su kaç derecede kaynar","Temiz su deniz seviyesinde 100°C'de kaynar. Rakım yükseldikçe kaynama sıcaklığı düşer."],
["donma sıcaklığı|su kaç derecede donar","Saf su 0°C'de donar. Tuzlu su daha düşük sıcaklıkta donar; bu yüzden kışın yollara tuz serpilir."],
["ışık hızı|saniyede kaç kilometre ışık","Işık boşlukta saniyede yaklaşık **299.792 km** yol alır."],
["ses hızı|ses saniyede kaç metre","Ses havada yaklaşık saniyede 343 metre gider; bu yüzden şimşek sesi ışıktan sonra duyulur."],
["deprem nedir|deprem nasıl olur|l fay hatları","Deprem, yer kabuğundaki fay hatlarında biriken enerjinin aniden boşalmasıyla yer sarsıntısıdır."],
["deprem anında ne yapılır|depremde ne yapmalı|çök kapan tutun","Depremde çök, kapan ve tutun; pencerelerden ve ağır eşyalardan uzak dur. Sonra sakinçe çıkışa yönel."],
["yıldırım nedir|şimşek neden olur","Şimşek, bulut içi elektrik yüklerinin boşalmasıdır; gök gürültüsü bu ani ısınmanın sesidir. Fırtınada metalden ve yüksek yerlerden uzak dur."],
["rainbow|gökkuşağı nasıl oluşur","Güneş ışığı yağmur damlalarında kırılıp renklere ayrılır; gökkuşağı böyle oluşur."],
["ay tutulması|güneş tutulması farkı","Ay tutulması Dünya, Ay ile Güneş arasına girince olur. Güneş tutulmasında Ay, Güneş'in önünden geçer."],
["mevsimler neden olur|yaz kış neden değişir","Dünya ekseni eğik olduğu için güneş ışınları yılın farklı zamanında farklı açıyla vurur; mevsimler böyle oluşur."],
["gelgit|med cezir nedir","Ay ve Güneş'in çekim gücü okyanuslarda gelgit oluşturur; kıyı şeridi günde iki kez yükselip alçalır."],
["volkan nedir|yanardağ nasıl patlar","Volkan, yer altındaki magmanın yüzeye çıktığı açıklıktır. Basınç artınca patlama olur."],
["tsunami nedir|tsunami nasıl oluşur","Tsunami genelde deniz altı depreminin yaptığı dev dalgalardır. Kıyıya hızla yaklaşır; deprem sonrası sular çekilirse hemen yükseğe çık."],
["fotosentez ne demek|bitkiler nasıl beslenir","Bitkiler güneş ışığı, su ve karbondioksiti kullanarak şeker üretir; buna fotosentez denir ve oksijen açığa çıkar."],
["solunum ne demek|oksijen ne işe yarar","Solunumla aldığımız oksijen, besinleri enerjiye çevirir. Karbondioksit ise dışarı verilir."],
["kalp ne işe yarar|kalp nasıl çalışır","Kalp, kanı tüm vücuda pompalayan kaslı bir organdır; dakikada ortalama 60-100 kez atar."],
["beyin ne kadar|beyin ağırlığı|beyin kaç gram","Yetişkin insan beyni yaklaşık 1,3-1,4 kilogram ağırlığındadır."],
["aşı nasıl çalışır|aşı ne işe yarar","Aşı, bağışıklık sistemine mikrobu tanıtarak önceden hazırlıklı hâle getirir; böylece gerçek hastalıkla karşılaşınca vücut hızla savunmaya geçer."],
["antibiyotik nedir|antibiyotik ne için|virüse antibiyotik","Antibiyotik bakteriyel enfeksiyonlarda kullanılır; virüslere (grip, nezle) etkisi yoktur. Gereksiz kullanımı direnç oluşturur."],
["vitamin c vitamini|d vitamini ne işe yarar","C vitamini bağışıklık ve cilt için önemlidir; narenciye ve sebzelerde bulunur. D vitamini kemik sağlığı için kritiktir ve güneş ışığıyla sentezlenir."],
["omega 3|balık yağı faydası","Omega-3 sağlıklı yağlardır; kalp ve beyin sağlığını destekler. Balık, ceviz ve keten tohumunda bulunur."],
["sigara zararları|tütünün zararları","Tütün dumanındaki binlerce kimyasal kanser, kalp ve akciğer hastalıkları riskini artırır. En sağlıklı adım bırakmaktır."],
["alkol zararı|içkinin zararı","Alkol karaciğer, beyin ve kalp üzerinde olumsuz etki yapar; özellikle çocuklar ve hamileler için kesinlikle uzak durulmalıdır."],
["obezite nedir|fazla kilo riski","Obezite, vücutta sağlığı bozacak düzeyde yağ birikmesidir. Kalp, şeker ve eklem hastalıkları riskini artırır."],
["tansiyon normal kaç|tansiyon ölçüsü|büyük tansiyon","Sağlıklı yetişkin tansiyonu genelde 120/80 mmHg civarındadır. Düzenli ölçüm ve hekim takibi önemlidir."],
["şeker hastalığı|diyabet nedir","Diyabet, kan şekerini düzenleyen insülinin yetersizliği ya da etkisizliğidir. Beslenme, hareket ve hekim takibi yönetimi kolaylaştırır."],
["sporun faydaları|egzersizin faydası|hareket etmek","Düzenli hareket kalp sağlığını, ruh hâlini ve uyku kalitesini iyileştirir. Haftada en az 150 dakika orta tempolu aktivite önerilir."],
["yoga nedir|meditasyon ne işe yarar","Yoga beden ve nefes çalışmalarını birleştirir; meditasyon zihni sakinleştirir. İkisi de stresi azaltmaya yardımcı olur."]
);

function dynFill(a,c){
 const yday=Math.floor((c.now-new Date(c.now.getFullYear(),0,0))/864e5);
 return a.replace('{theme}',c.theme).replace('{libCount}',String(c.libCount))
 .replace('{audio}',String(c.audio)).replace('{video}',String(c.video)).replace('{fav}',String(c.fav))
 .replace('{cur}',c.cur?c.cur.title:'henüz bir şarkı seçilmedi')
 .replace('{plat}',c.plat).replace('{dayOfYear}',String(yday))
 .replace('{standalone}',c.standalone?'kurulu uygulama olarak':'tarayıcı sekmesinde')
 .replace('{standaloneText}',c.standalone?'Yani ana ekrandaki AİDO simgesinden uygulama gibi açıyorsun.':'Ana ekrana eklemek için üstteki ⤓ düğmesini kullanabilirsin.');
}
function calc(text){
 const f=F(text).replace(/\barti\b/g,'+').replace(/\beksi\b/g,'-').replace(/\bcarpi\b/g,'*').replace(/\bkere\b/g,'*').replace(/\bbölü\b/g,'/').replace(/\bbölu\b/g,'/').replace(/\bbolu\b/g,'/');
 let m=f.match(/(-?\d+(?:[.,]\d+)?)\s*(?:%|yuzde)\s*(-?\d+(?:[.,]\d+)?)/);
 if(m){ const p=parseFloat(m[1].replace(',','.')), n=parseFloat(m[2].replace(',','.')); const r=n*p/100; return n+' sayısının %'+p+'si = '+fmt(r)+'.'; }
 m=f.match(/(-?\d+(?:[.,]\d+)?)\s*([+\-*/])\s*(-?\d+(?:[.,]\d+)?)/);
 if(!m) return null;
 const a=parseFloat(m[1].replace(',','.')), b=parseFloat(m[3].replace(',','.'));
 if(m[2]==='/'&&b===0) return 'Sıfıra bölme yapılamaz; başka bir sayı dene.';
 const r=m[2]==='+'?a+b:m[2]==='-'?a-b:m[2]==='*'?a*b:a/b;
 return fmt(a)+' '+m[2]+' '+fmt(b)+' = **'+fmt(r)+'**.';
}
function fmt(n){ return (Math.round(n*1000)/1000).toString().replace('.',','); }
function answer(text){
 const raw=String(text||'').trim(); if(!raw) return 'Bir şey yaz, hemen cevaplayayım.';
 const nm=raw.match(/(?:benim\s+adım|adım)\s+([^\s.,!?]{2,24})/i);
 if(nm){ const name=nm[1].replace(/^[A-Za-zğüşöçıİĞÜŞÖÇ]+$/,''); const clean=nm[1]; const m=mem(); m.name=clean; saveMem(m); return 'Memnun oldum, **'+clean+'**! Adını bu cihazda hatırlayacağım. Şimdi ne dinlemek istersin?'; }
 const c=ctx(); const f=F(raw);
 const cc=calc(raw); if(cc) return cc;
 if(/saat kac|saat kacta|zaman nedir|kac saat/.test(f) && !/kac saat uyu/.test(f)) return 'Şu an saat **'+c.now.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+'**. Tarih: '+c.now.toLocaleDateString('tr-TR')+' ('+c.gun+').';
 if(/gunlerden|hangi gun|bugun ne gun/.test(f)) return 'Bugün günlerden **'+c.gun+'**. İyi bir gün geçirmeni dilerim!';
 if(/tarih|ayin kaci|bugun kac|bugunun tarihi/.test(f)) return 'Bugünün tarihi **'+c.now.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})+'** ('+c.gun+').';
 if(/hangi yildayiz|yil kac|bu sene kac/.test(f)) return 'Şu an **'+c.now.getFullYear()+'** yılındayız.';
 if(/(^|\s)(yasim|yas) (kac|hesap)/.test(f)) return 'Doğum yılını yaz, hesaplayayım. Örneğin “2005 doğumluyum” de.';
 let dm=raw.match(/(\d{4})\s*doğumluyum|(\d{4}) dogumluyum/i);
 if(dm){ const y=+dm[1]||+dm[2]; const age=c.now.getFullYear()-y; if(age>=0&&age<130) return y+' doğumluysan şu an yaklaşık **'+age+' yaşındasın**. Doğum günün bu yıl geçtiyse yaşın tam '+age+', geçmediyse '+(age-1)+' olur.'; }
 if(/burc/.test(f)){ const wm=raw.match(/(\d{1,2})[.\/](\d{1,2})/); if(wm){ const d=+wm[1],mo=+wm[2]; const z=['Oğlak ♑','Kova ♒','Balık ♓','Koç ♈','Boğa ♉','İkizler ♊','Yengeç ♋','Aslan ♌','Başak ♍','Terazi ♎','Akrep ♏','Yay ♐','Oğlak ♑']; const cuts=[20,19,21,20,21,21,23,23,23,23,22,22]; const idx=d<=cuts[mo-1]?mo-1:mo%12; return 'Doğum gününe göre burcun yaklaşık **'+z[idx]+'**. (Kesin sınır günleri için takvimine bir göz atarım, yine de eğlencesine bakarız.)'; } return 'Burcunu söyleyeyim: doğum gününü yaz, örneğin 15.06.'; }
 let best=0,out=null;
 for(const [ks,a] of KB){ let sc=0,wordHit=false; for(const k of ks.split('|')){ const kk=F(k); if(!kk) continue; if(f.includes(kk)) sc+=2+Math.min(6,kk.length/4); else if(!wordHit&&kk.split(' ').some(w=>w.length>3&&f.split(' ').includes(w))) wordHit=true; } if(wordHit) sc+=1; if(sc>best){best=sc;out=a;} }
 if(out&&best>=3) return dynFill(out,c);
 if(out) return dynFill(out,c);
 return 'Bunu tam anlayamadım ama şu konularda uzmanım: şarkı indirme, tema, ekolayzer, dosya ekleme, uygulama kurulumu ve günlük genel sorular. İstersen “yardım” yaz, sana soruListesi vereyim.';
}
function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function bubble(role,text){
 const box=document.getElementById('assistantMsgs'); if(!box) return;
 const d=document.createElement('div'); d.className='amsg '+role; d.innerHTML=esc(text).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
 box.appendChild(d); box.scrollTop=box.scrollHeight;
 const m=mem(); m.msgs=(m.msgs||[]).concat([{r:role,t:text}]); m.msgs=m.msgs.slice(-40); saveMem(m);
}
function welcome(){
 const box=document.getElementById('assistantMsgs'); if(!box) return; box.innerHTML='';
 const m=mem();
 if(m.msgs&&m.msgs.length){ m.msgs.forEach(x=>{ const d=document.createElement('div'); d.className='amsg '+x.r; d.innerHTML=esc(x.t).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>'); box.appendChild(d); }); box.scrollTop=box.scrollHeight; return; }
 const c=ctx(); const hi=c.name?('Merhaba '+c.name+'! '):'Merhaba! ';
 bubble('bot',hi+'Ben AİDO Asistan, Adnan\'ın mini robot yardımcısıyım. Şarkı indirme, tema, ekolayzer, uygulama kurulumu ve günlük sorularını cevaplayabilirim. Kurucumuz Adnan\'dır; bana “kurucusu kim?” diye sorabilirsin.');
}
function send(text){
 const inp=document.getElementById('assistantInput'); const q=(text!==undefined?text:(inp?inp.value:'')).trim(); if(!q) return;
 if(inp) inp.value='';
 bubble('user',q);
 const box=document.getElementById('assistantMsgs'); const typ=document.createElement('div'); typ.className='amsg bot typing'; typ.textContent='yazıyor…'; box.appendChild(typ); box.scrollTop=box.scrollHeight;
 setTimeout(()=>{ typ.remove(); bubble('bot',answer(q)); },260);
}
function open(){ const p=document.getElementById('assistantPanel'); if(!p)return; p.hidden=false; welcome(); const b=document.getElementById('btnAssistant'); if(b)b.classList.add('on'); const i=document.getElementById('assistantInput'); if(i) setTimeout(()=>i.focus(),60); }
function close(){ const p=document.getElementById('assistantPanel'); if(p)p.hidden=true; const b=document.getElementById('btnAssistant'); if(b)b.classList.remove('on'); }
function toggle(){ const p=document.getElementById('assistantPanel'); if(!p)return; p.hidden?open():close(); }
function bind(){
 const b=document.getElementById('btnAssistant'); if(b) b.addEventListener('click',toggle);
 const x=document.getElementById('assistantClose'); if(x) x.addEventListener('click',close);
 const form=document.getElementById('assistantForm'); if(form) form.addEventListener('submit',e=>{e.preventDefault(); send();});
 const panel=document.getElementById('assistantPanel');
 if(panel){
 }
}
window.AidoAssistant={answer,open,close,toggle,bind,KB_COUNT:KB.length};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bind); else bind();
})();
