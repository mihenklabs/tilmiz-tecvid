# Yapılacaklar: 2. büyük düzenleme

Kullanıcının telefonda denedikten sonraki geri bildirimi (9 Aralık 2026). **10 Aralık 2026'da yapıldı** (kullanıcı “başla” dedi; ek istek: Osmanlıca'nın sadeliği, Tilmiz'in kapsamı: bildirimler, açılış).
Sıra, sonraki adımların öncekilere dayanmasına göre konuldu. Her adım bitince test, derleme, commit ve push yapılır
(push siteyi ve telefondaki uygulamayı günceller).

## Ana ilke (değişti)
Hedef **Kur’an’ı doğru okumayı öğretmek ve doğru okunup okunmadığını sınamak**. Ders anlatımı iyi bulundu, kalıyor.
Kural adlarını ezberletmek yok: hiçbir alıştırma “bu kuralın adı ne?” diye sormaz. Sorular doğrudan okumaya dönük olur:
nasıl okunur, nerede uzatılır, nerede genizden okunur, nerede durulur. Genel kurgu Tilmiz Osmanlıca’ya benzer
(`D:\Tilmiz\TilmizOsmanlica`, oradaki `YAPILACAKLAR.md` ve `src/app.js` örnek alınır), tecvide göre farklılıklarıyla.

## A. Sadeleştir
1. **Kural adı soran soruları kaldır**: örnek soruları (“işaretli yerde hangi kural var?”), “hangi med olur?”, “hangi idğâm?”
   gibi elle yazılmış sorular, nûn kuralı/kamerî-şemsî adlı üretilen sorular. Yerine D bölümündeki okuma soruları gelir.
2. **Yalnızca okumayla ilgili konular kalsın.** Okuyuşu doğrudan etkilemeyen kuram çıkar ya da kısalır
   (kullanıcı 9 Aralık 2026'da bu anlayışı onayladı):
   - Çıkar: sıfatların sınıflandırması ve adları (hems/cehr, şiddet/rehâvet, isti‘lâ/istifâl, itbâk, izlâk vb.), lahn-ı celî/hafî terimleri,
     17 mahreç numaraları, vakıf türlerinin adları (tâm, kâfî, hasen, kabîh).
   - Kalsın, okumaya dönük anlatılsın: harfin nereden ve nasıl çıktığı (ح/ه, ع/ء, ق/ك, ص/س ayrımı), kalın/ince okunan harfler,
     kalkale, uzatmalar (kaç hareke), ğunne, nûn ve mîmin okunuşları, durma ve başlama, durak işaretleri.
   - Kural adları anlatımda bir kez geçebilir (Türkiye’de hocalar bu adları kullanır) ama soru konusu olmaz.
3. **Çalış sekmesini ve yıldızlı aralıklı tekrarı kaldır** (Osmanlıca’daki gibi). Dersler zaten var. Kayıt `v: 2`; eski kayıt `normalize`
   ile taşınır (XP, seri, geçilen dersler kalır), localStorage anahtarı `tilmiz-tecvid-v1` aynı kalır.

## B. Arayüz ve akış (Osmanlıca gibi)
4. **3 sekme: Dersler · Antrenman · Gelişim**; ⚙ Ayarlar üstte. Pratik → Antrenman olur.
5. **Kilitli derse dokununca** “Bu dersi şimdi açmak ister misin?” sorulup açılabilsin (Osmanlıca’daki gibi). Ayarlar’a gitmek gerekmesin.
6. **Gelişim ekranı Osmanlıca’nınkine çok benzer** olsun: XP, günlük hedef, seri, 30 gün grafiği, zorlandığın yerler
   (tecvidde: zorlandığın kurallar ve harfler), rozetler.
7. **Önceki karta dönme** düğmesi: önceki soru cevabıyla birlikte salt okunur gösterilir.
8. **Tecvid sözlüğü**: üst çubukta küçük simge. Terimler (izhâr, ihfâ, ğunne, medd-i muttasıl, sekte, vasl hemzesi…) kısa açıklama,
   nasıl okunduğu ve örnek ayet kelimesiyle (renkli). Arama Türkçe terimde ve Arapça yazılışta. Başvuru aracı, alıştırma değil.

## C. Alıştırma motoru
9. **8 soru sınırı kalksın, ustalığa göre ilerlesin**: her öğe (harf, kelime, kural yeri) art arda 2 kez doğru cevaplanınca öğrenildi sayılır
   (Osmanlıca’daki kural); yanlış soru birkaç soru sonra yeniden gelir; ders, öğeler öğrenilene kadar sürer; ilerleme çubuğu.
10. Doğru cevapta kendiliğinden sonraki soruya geçilir; yanlışta doğrusu gösterilir, “Devam” ile geçilir.

## D. Okumaya dönük soru türleri (sessiz olanlar; sesli olanlar E ve F’de)
11. **Harfe dokun**: ayet kelimesi büyük gösterilir; “Burada hangi harfi uzatırsın?”, “Genizden (ğunneyle) okuduğun harf hangisi?”,
    “Hangi harfte ses yaylanır (kalkale)?”, “Hangi lâm okunmaz?”, “Okunmayan harf hangisi?”. Kullanıcı harfe dokunur.
    Doğru yerler `src/tecvid.js` çözümleyicisinden ve doğrulanmış `ornekler.json`dan gelir.
12. **Ne kadar uzatılır?** işaretli med için 2 / 4–5 / 6 hareke (kural adı sorulmaz).
13. **Nasıl okunur?** Latin harfli okunuş seçenekleri, tecvidi yansıtır: ör. “min şerri” / “mim şerri”; “leyunbezenne” / “leyumbezenne”;
    durunca “ehad” / “ehadun” / “ehadâ”. Yanlış seçenekler tek bir tecvid hatasıyla üretilir (Osmanlıca’daki `nearMiss` gibi). Okunuşlar
    elle yazılır ya da denetlenir; uydurma yok.
14. **Durak ve başlama**: “Burada durursan son kelimeyi nasıl okursun?”, “Bu işarette durulur mu?”, “Bu kelimeyle başlarsan nasıl okursun?”.
15. **Harfi ayırt et**: ح/ه, ع/ء, ق/ك, ص/س, ط/ت, ظ/ذ/ز, ض/د çiftlerinde “hangi harf?” (önce görselle; ses gelince dinleyerek).

## E. Seslendirme (zorunlu; cihaz TTS’i kullanılmaz)
16. **Lisansı uygun tecvidli kayıt bul ve kaynağını not et.** Adaylar araştırılacak: ayet kayıtları (EveryAyah, QuranicAudio, Tanzil ses),
    kelime kelime ses ve kelime zamanlamaları (QUL / Quran.com, Tarteel). Koşul: çevrimdışı saklama ve yeniden dağıtıma izin, atıf.
    Uygun kaynak yoksa ya da harf/örnek sesleri gerekirse **bir hâfızın izinli kaydı** (kayıt yönergesi ve dosya adları hazırlanır,
    kaydı kullanıcı ayarlar).
17. **Ses paketi**: mevcut `src/ses.js` altyapısı (indirilen paket, Cache Storage). Paket boyutu küçük tutulur (Fâtiha + Amme + örnekler).
18. **Arayüzde dinleme**: ders anlatımındaki örnekler, sorular, renkli okuma (ayeti dinlerken okunan kelime vurgulanır), sözlük.
19. **Dinleyerek sorular**: “Dinle, hangi kelime okundu?”, “Dinle, okuyucu nerede uzattı?” (harfe dokun).

## F. Kullanıcıyı dinleyip doğrulama
20. **1. adım: Oku ve karşılaştır**: kullanıcı ayeti/kelimeyi okur, kaydeder (yalnızca bellekte), kendi sesini ve hâfızın okuyuşunu art arda dinler,
    “Doğru okudum / Zorlandım” der. Gizlilik politikasına mikrofon bölümü.
21. **2. adım: Otomatik kontrol (araştırma)**: cihaz içinde çalışan bir Kur’an konuşma tanıma modeliyle kelimelerin doğru okunup okunmadığını
    denetle (ör. açık lisanslı Kur’an’a ince ayarlı Whisper türü modeller; isteğe bağlı indirme, ses cihazdan çıkmaz, sunucu yok).
    Med süresi, ğunne gibi tecvid ayrıntılarının otomatik ölçülmesi ayrı araştırma: önce süre/enerji ölçümüyle basit kontroller
    (ör. uzatma yeterince uzun mu), sonra gerekirse model. Tilmiz’deki `docs/arastirma/konusma-tanima.md` bulguları (hazır modellerin harf
    düzeyinde başarısız olduğu) dikkate alınır. Sonuçlar kullanıcıya rapor edilir, karar onun.

## G. Antrenman (yan etkinlikler)
22. **Karışık antrenman** (zorlanılanlar daha sık) ana etkinlik; ayet ve kelime okuma.
23. Renkli okuma ve “Kuralı bul” yan etkinlik olarak kalır (kural adı soran tek yer burası olabilir; istenirse o da okumaya çevrilir).

## H. Sonra
24. Rozetler Osmanlıca’daki düzene göre güncellenir; testler yeni akışa göre yeniden yazılır; CLAUDE.md güncellenir.
25. Android tarafında değişiklik gerekmez (mikrofon izni TWA’da Chrome üzerinden istenir); yalnızca site güncellenir.
    Gerçek telefonda mikrofon ve ses paketi denenir.

## Durum (10 Aralık 2026)
- ✅ A (sadeleştirme), B (3 sekme, kilit onayı, Gelişim, önceki kart, sözlük), C (ustalık motoru), D (okuma soruları), G (antrenman), F 1. adım
  (Ayeti oku: kaydet ve dinle), hatırlatmalar ve açılış sorusu. Testler 29/29.
- ⏳ E (seslendirme): kullanıcı kararı **izinli hâfız kaydı** (10 Aralık 2026). Hazır: `docs/ses-kaydi/` yönerge, izin taslağı, 670 dosyalık liste;
  `tools/ses-paketi.mjs`; uygulama paketi tanıyor. Bekleyen: kullanıcının bir hâfız bulması, imzalı izin, kayıtlar. Sonra: paket, yayın (onayla),
  gerekirse okunan kelimeyi vurgulamak için kelime zamanlaması (kendi kaydımız için hizalama gerekir).
- ⏳ F 2. adım: HisnLabs/tajweed-v2 (Apache-2.0, ONNX int8 23 MB) ile isteğe bağlı indirilen cihaz içi telaffuz kontrolü denemesi; sonuçlar “öneri” olarak.
- ⏳ Play'de bildirimler için yeni Android paketi (enableNotifications ve gerekirse Tilmiz'deki yerel hatırlatma köprüsü); kullanıcı şifreyle derler.
- ✅ 11 Aralık 2026: E (seslendirme) Wikimedia Commons'taki Aaqib Azeez kayıtlarıyla yapıldı (Fâtiha + Amme ayet ayet, Fecr hariç; 18,7 MB paket,
  kök sitede). Kalan: Fecr için başka açık kayıt, ders okunuşları ve harf sesleri (açık kaynakta bulunamadı), kelime zamanlaması, hoca dinlemesi.

## Ana oturumdan gelen öneri (11 Aralık 2026, kullanıcı iletti): kelime düzeyinde kural bulma
Yöntemin çoğu zaten var (src/tecvid.js): Tanzil metni ayet → kelime (boşluklar; Tanzil'in kelime sınırları kullanılır, ayrı bir
kelime kaynağına gerek yok), harf + hareke + mushaf işareti desenleri, iki kelime arası kurallar, vasl/vakıf ayrımı, doğrulanmış örneklerle test,
emin olunamayanların işaretlenmemesi. Eklenecek iki şey:
1. **“Ayette bul” sorusu**: ayetin tamamı gösterilir, kullanıcı ilgili kelimeye dokunur. Derslerde okumaya dönük sorulur (“Bu ayette genizden
   okuduğun kelime hangisi?”, “Uzatarak okuduğun kelime hangisi?”); kural adıyla soran biçimi (“ihfâ hangi kelimede?”) yalnızca Kuralı bul'da.
   Doğru cevap: o ayette kuralın geçtiği bütün kelimeler. Yalnızca çözümleyicinin Amme'de kural kural denetlenmiş kurallarıyla.
2. **Hoca kontrol listesi**: çözümleyicinin bilerek işaretlemediği yerler (belirsiz ٓ, durakta يَسْرِ türü iki okunuşlu râ, فِرْق, ayet içi
   durak işaretlerinde durunca değişen kurallar) ve ses bölmesinde “belirsiz” çıkan sureler `docs/hoca-kontrol.md`'ye otomatik yazılsın.
- ✅ 11 Aralık 2026: “Ayette bul” sorusu (derslerde ğunne / okunmayan harf / uzun med / kalkale kelimesi; Kuralı bul'da kural adıyla) ve
  hoca kontrol listesi (`node tools/hoca-kontrol.mjs [bolme-raporu.json]` → docs/hoca-kontrol.md) yapıldı.
