# Tilmiz Tecvid – proje devir notu (Claude Code için)

Kullanıcıyla Türkçe konuş. Kardeş uygulama: Tilmiz (Arapça, `D:\ElifBe`, yayında mihenklabs.github.io/tilmiz). Oradaki dosyalara dokunma;
yapı ve mantık oradan uyarlandı. Diğer kardeş: TilmizOsmanlica (ayrı oturum/klasör).

## Uygulama
Türkçe konuşanlara Kur’an okumada tecvid kurallarını öğreten, ücretsiz, reklamsız, veri toplamayan PWA. Hedef kitle 7+.
Geliştirici Mihenk Labs. Lisans GPL-3.0-or-later. Şifre ya da anahtarlar asla dosyalara yazılmaz.

### Depo yapısı
- `src/index.html` (şablon), `src/style.css`, `src/app.js` (arayüz ve öğrenme motoru), `src/tecvid.js` (tecvid çözümleyici, `TJ`),
  `src/ses.js` (ses paketi altyapısı, `SES`), `src/notify.js` (hatırlatmalar), `src/nudge.js` (bildirim izni / değerlendirme kartı; ikisi Osmanlıca'dan, o da Tilmiz'den).
  Derlemede tecvid → ses → mastery → progress → notify → nudge → app sırasıyla tek betik olur. Veri `DATA("ad")` ile okunur.
- `data/*.json`: `quran` (Tanzil metni), `kurallar` (30 kural: ad, grup, ders, kısa açıklama, Kuralı bul şıkları `sec`; renkli okuma, sözlük ve özetlerde kullanılır),
  `ornekler` (193 doğrulanmış örnek: [kural, "sure:ayet", kelime]), `dersler` (5 bölüm, 21 ders: anlatım `adim`, soru birimleri `units`),
  `okunus` (35 elle yazılmış Latin harfli okunuş sorusu: doğru + tek tecvid hatasıyla ayrılan yanlışlar), `sozluk` (32 tecvid terimi),
  `vakif` (Medine ve Türkiye mushafı işaretleri, sekte yerleri). `docs/arastirma/ses-ve-tanima.md`: ses kaynağı ve telaffuz modeli araştırması.
- `app.config.json`: ad, kısa ad, geliştirici, GitHub kullanıcısı/depo (`tilmiz-tecvid`), paket kimliği, iletişim, `sesUrl` (boş).
  Metinlerde `{{APP_NAME}}`, `{{SES_URL}}` vb. yer tutucular derlemede doldurulur.
- `tools/build.mjs` → `dist/tilmiz-tecvid.html` (tek dosya, yazı tipleri gömülü) ve `dist/site/` (PWA, içerik özetli dosya adları, otomatik sürümlenen service worker).
  `tools/quran-import.mjs` (Tanzil → data/quran.json), `tools/fonts.mjs` (@fontsource → src/fonts), `tools/assets/simge.mjs` (PNG simgeler: Tilmiz ailesinden ت, koyu yeşil zemin, safran med işareti; `simge.html` başsız tarayıcıda çizilir), `tools/serve.mjs` (yerel sunucu, 8095; launch.json "site").
- `test/ui/ekran.mjs` (Tilmiz'den): gerçek tarayıcıda (Chrome/Edge başsız) 14 ekran × 320/412 px × %100/%200 yazı × açık/koyu; taşma, form yazısı,
  dokunma alanı (ana düğme ≥44 px), renk karşıtlığı. `npm run test:ui`; Pages iş akışında da çalışır.
- `tools/assets/magaza.mjs` → `store/` (Play simgesi, 1024x500 tanıtım görseli, 6 ekran görüntüsü 1080×1920). Metinler `docs/magaza-metinleri.md`,
  Play beyan taslağı `docs/play-beyanlari.md`.
- `android/` + `tools/android/integrate.mjs`: Tilmiz'in yerel hatırlatma köprüsü (PlanBridge postMessage + AlarmManager; widget yok); `aab.ps1` çağırır,
  AAB'nin imzasını (META-INF + yükleme anahtarı parmak izi) denetler.
- `test/`: node:test + jsdom (34 test). `npm test` derler ve çalıştırır; `.githooks/pre-commit` commit öncesi çalıştırır (`git config core.hooksPath .githooks` yapıldı).
- `kaynak/` (git dışı): indirilen Tanzil dosyası `tanzil-uthmani-1.1.txt`; varsa bir test quran.json'un birebir aynı olduğunu denetler.
- Node bash'te PATH'te değil: `export PATH="/c/Program Files/nodejs:$PATH"`. Windows'ta Python ile dosya yazarken `newline=""`.

### Kur’an metni (değiştirilmez)
- Kaynak: Tanzil Quran Text (Uthmani, Version 1.1), CC BY 3.0, değiştirmeden kullanma şartı; tanzil.net bağlantısı ve atıf Ayarlar → Hakkında'da,
  telif bloğu `quran.json` `src.notice` alanında, açıklama `data/LICENSE-quran.md` (sitede de yayımlanır). Alınanlar: Fâtiha + 78–114 ve ders örnekleri için 18 tek ayet.
- Tanzil, surelerin (1 ve 9 hariç) ilk ayetinin başına besmeleyi ekler; uygulama yalnızca gösterirken ayırır (`TJ.splitBasmala`).
- Ders metinlerinde Kur’an alıntısı `[[sure:ayet|kelime(ler)]]` biçiminde yazılır; ekranda Tanzil metninden harfi harfine alınır (NFD karşılaştırma, çünkü
  elle yazılan şedde/hareke sırası farklı olabiliyor). Test, her alıntının bulunduğunu denetler. Yeni alıntının ayeti yoksa `quran-import.mjs` EXTRA listesine ekle.

### Tecvid çözümleyici (src/tecvid.js)
- Tanzil işaretlerini kullanır: sükûnlu nûn = izhâr, harekesiz nûn = idğâm/ihfâ, ۢ ۭ iklâb, ٓ uzun med, ٰ ve harekesiz ا و ي med harfi, ۟ okunmayan harf,
  ۥ ۦ zamir sılası, ٱ vasl hemzesi. Hafs; ayet içinde vasl, ayet sonunda vakıf varsayılır.
- Bulduğu kurallar: nûn/tenvin (5), mîm-i sâkin (3), ğunne, misleyn/mütecâniseyn/mütekâribeyn, 10 med, kalkale suğrâ/kübrâ, lâm-ı ta‘rîf,
  râ ve lafzatullah kalın/ince. Emin olunamayanlar işaretlenmez (ör. durakta يَسْرِ, فِرْق, مِصْر/قِطْر türü, belirsiz ٓ).
- Amme cüzünün bütün çıktısı kural kural gözden geçirildi (8 Aralık 2026). `ornekler.json`'daki her örnek elle seçildi ve test çözümleyicinin aynı kuralı bulduğunu denetler.
  Çözümleyici değişince tecvid testleri ve örnekler birlikte kontrol edilmeli. Hoca kontrolü önerilir.

### Özellikler: 2. düzenleme (10 Aralık 2026, kullanıcı geri bildirimi; jsdom testleriyle denendi)
Kurgu Tilmiz Osmanlıca'dan (sadelik), kapsam Tilmiz'den (hatırlatmalar, sözlük). Hedef **doğru okumak**; kural adı ezberletilmez.
- **3 sekme: Dersler · Antrenman · Gelişim (17 Aralık: Dersler · Pratik · Mushaf · Gelişim)**; üstte kâmus (tecvid sözlüğü) ve ⚙. Çalış sekmesi, yıldızlı aralıklı tekrar, XP ve günlük plan kaldırıldı.
- **Açılış**: “Kur’an’ı harekeli okuyabiliyor musun?”; hayırsa Tilmiz’in Elifbâ bölümüne bağlantı ya da “Yine de başla”.
- **Dersler** (5 bölüm, 21 ders): Harflerin okunuşu (boğaz harfleri; ق/ك, peltek ve ıslıklı; kalın-ince; dudak ve ğunne), Nûn ve mîm, Uzatmalar,
  Kalkale-kalın/ince okuma, Durma ve başlama. Kuram (sıfat adları, lahn türleri, mahreç numaraları, vakıf türü adları) çıkarıldı.
  Sırayla açılır; kilitli derse dokununca onayla açılır (`S.unl`); Ayarlar'dan kilit kapatılabilir.
- **Ustalık motoru** (Osmanlıca'daki): ders, her birim art arda 2 kez doğru cevaplanınca biter; yanlış birim sıfırlanır, 2 soru sonra yeniden gelir;
  ilerleme çubuğu; doğruda kendiliğinden geçiş, yanlışta “Devam”; “Önceki” ile cevaplanmış kartlara salt okunur bakılır; “Bilmiyorum”.
- **Okuma soruları** (`exQ` ve diğerleri, src/app.js): harfe dokun (uzatılan / ğunneli / okunmayan / kalkale yapılan / her zaman kalın harf;
  doğru yerler çözümleyiciden), “işaretli nûn/mîm nasıl okunur?” (okunuş tarifleriyle), “ne kadar uzatılır?” (2 / 4–5 / 6 / durunca 2-4-6),
  râ ve lafzatullah kalın/ince, lâm okunur mu, Latin harfli okunuş (okunus.json), benzer harf ayırt etme (tarifle), durunca nasıl bitirilir, durak işaretleri.
  “Ayette bul” (`bulQ`): ayetin tamamı, doğru kelimeler o ayette ğunneli / okunmayan harfli / 4+ hareke uzatılan / kalkaleli bütün kelimeler;
  kural adıyla biçimi (`bulKuralQ`) yalnızca Kuralı bul'da. Test: derslerde hiçbir şık ve soru metni kural adı içermez, her birim geçerli soru üretir.
- **Hoca kontrol listesi**: çözümleyici emin olmadığı yerleri `analyze().unsure` ile nedeniyle kaydeder (işaretlemez); `node tools/hoca-kontrol.mjs
  [bolme-raporu.json]` → `docs/hoca-kontrol.md` (belirsiz yerler, ayet içi durak işaretleri, elle yazılan okunuşlar, ses bölmesinde belirsiz sureler).
- **Antrenman**: Karışık okuma (açılan derslerin birimleri, zorlanılanlar `S.err` ağırlıklı), Ayeti oku (sesli oku, MediaRecorder ile kaydet ve
  dinle, yalnızca bellekte; sonra kurallara göre renkli metin ve dikkat edilecek yerler, “Doğru okudum / Zorlandım” → `S.oku`), Renkli okuma,
  Kuralı bul (kural adı soran tek yer, yan etkinlik), Durak işaretleri.
- **Gelişim** (Osmanlıca'daki gibi): seri, ders, rozet sayıları; bugünün ve 30 günün doğru cevapları; bölüm çubukları; okuma; 51 rozet,
  mozaik, rozet penceresi, rozetle açılan 7 tema; zorlandığın yerler.
- **Hatırlatmalar** (notify.js): alışkanlığa göre günde en çok bir, sessiz saatler, seri hatırlatması; PWA'da service worker periyodik eşitlemesiyle.
  Play (TWA) uygulamasında yerel AlarmManager köprüsüyle (android/, 0.2.0 paketiyle gelir; kullanıcı imzalayıp yükler). Bildirim izni kartı (nudge.js) Dersler ekranında.
- Kayıt `v: 2`, anahtar `tilmiz-tecvid-v1`; 1. sürüm kaydı `normalize` ile taşınır (8'de 6 ile geçilen dersler tamam; S.p, xp silinir). Yedek/geri yükleme, sıfırlama, tema.
- **Ses**: cihaz TTS'i yok. Hâfız okuyuşu için izinli kayıt gerekiyor (araştırma: ses dosyalarını barındırma izni olan kaynak bulunamadı;
  kelime zamanlaması quran-align CC BY 4.0 uygun). `SES` hazır; `sesUrl` + paket gelince “Hâfızdan dinle” düğmeleri kendiliğinden görünür
  (anahtarlar `ayet:<s>:<a>`). Otomatik telaffuz kontrolü için aday HisnLabs/tajweed-v2 (Apache-2.0, ONNX 23 MB), henüz eklenmedi.
- **Ses paketi (11 Aralık 2026, kullanıcı kararı: “internetten açık kaynaklı hâfız bul”)**: Wikimedia Commons'taki **Aaqib Azeez** mürettel
  kıraatleri (Hafs; yükleyen ve yazar Atcovi, “own work”; 24 sure CC0 1.0, 13 sure CC BY-SA 4.0; Fecr (89) Commons'ta yok). Araştırma:
  Kâbe imamı kayıtlarında haklar Harameyn idaresi/SBA'da (2022 mutabakatı), Alafasy “All rights reserved”, Quran.com/QuranicAudio yeniden dağıtımı yasak.
  Boru hattı: `tools/ses-commons.mjs <klasör>` (indirir, kaynak.json'a lisansları yazar) → `tools/ses-bol.mjs <sure-klasörü> <ayet-klasörü>`
  (ffmpeg silencedetect, eşik sure sure uyarlanır, kesimler sessizlik uzunluğu + ayet metni uzunluğu oranıyla dinamik programlamayla seçilir; başta
  istiâze varsa otomatik bulunur: Fâtiha ve A'lâ'da var; `bolme-raporu.json`: oranlar ~0,8–1,4, “net” denetimi; belirsiz kalan 83:26, 87:7, 98:5, 98:8
  durak işaretli ayet içi duraklamalar, 91 küçük fark) → `tools/ses-paketi.mjs <ayet-klasörü> <çıktı> --okuyan --lisans --kaynak kaynak.json`
  (Opus 40 kbps mono, sessizlik kırpma, loudnorm; index.json + LISANS.md). Ham dosyalar `D:\Tilmiz\tilmiz-tecvid-ses-ham` (git dışı), paket
  `D:\Tilmiz\tilmiz-tecvid-ses` → kök depo `mihenklabs.github.io/tilmiz-tecvid-ses/` (commit ceba069; 542 kayıt, 18,7 MB). `sesUrl` ayarlandı.
  ffmpeg: winget Gyan.FFmpeg 9.1 (kullanıcı kurulumu; bash'te `FFMPEG` ortam değişkeniyle tam yolu verilir).
  Uygulamada: Dersler/Antrenman'da indirme kartı (Sonra: 7 gün, Bir daha sorma), Ayarlar'da indir/güncelle/sil, renkli okumada “▶ Dinle” (besmele +
  ayet ayet, okunan ayet vurgulanır), soru geri bildiriminde ve Ayeti oku'da “Hâfızdan dinle”, Hakkında'da okuyan, lisans ve LISANS.md bağlantısı.
  SW kapsam dışı (`/tilmiz-tecvid-ses/`) dosyaları uygulama önbelleğine kopyalamaz. Yerelde serve.mjs paketi D:/Tilmiz/tilmiz-tecvid-ses'ten sunar.
  Henüz yok: okunuş/harf kayıtları (okunus:, harf:, okunusY: anahtarları); bu sorularda ayetin kaydı çalar.
- **Alıştırma sesleri (15 Aralık 2026, kullanıcı kararı: “bütün Kur’an yalnızca bilgisayarımda, uygulamada alıştırma ayetleri; her alıştırmada ses”)**:
  Commons'ta Aaqib Azeez'in 114 surenin hepsi var (Fecr dahil; 104 CC0, 10 CC BY-SA). `ses-commons.mjs <klasör> --all` hepsini indirir (5,7 GB,
  `D:\Tilmiz\tilmiz-tecvid-ses-ham\commons`, git dışı); `ayet-tum-opus/` bütün Kur’an'ın otomatik (denetlenmemiş) ayet bölmesi, yalnızca yerel.
  Her soru bir ayete bağlı (`q.ref`; harf, nûn-harf, lâm ve durak işareti sorularına `exFind` ile Kur’an'dan örnek yer bulunur, geri bildirimde
  gösterilir); test her ders/antrenman sorusunun ayetinin pakette olduğunu denetler. Paket: Fâtiha + Amme + `quran.json x` tek ayetleri (592 kayıt).
  Amme dışı ayetler `tools/ses-kontrol.mjs` sayfasında kullanıcı tarafından kulakla kesildi (`ham/kontrol.json`; `--uygula` keser). Ses varken doğru
  cevapta kendiliğinden geçilmez (“Hâfızdan dinle” + Devam).
- **Hâfız kaydı (kullanıcı kararı, 10 Aralık 2026: izinli hâfız kaydı; 11 Aralık'ta yerine Commons kaydı seçildi, belgeler gelecekteki kayıtlar için duruyor)**: `docs/ses-kaydi/` → `YONERGE.md` (okuyuş, ortam, dosya adları, öncelik),
  `IZIN.md` (taslak izin ve KVKK açık rıza metni; A: CC BY 4.0 önerilen, B: yalnızca Mihenk Labs), `liste.md`/`liste.csv` (670 dosya: besmele, 571 ayet,
  35 okunuş, 28 harf, 35 isteğe bağlı bilerek yanlış okunuş; `node tools/ses-liste.mjs` üretir). `node tools/ses-paketi.mjs <klasör>` paketi `dist/ses`'e
  hazırlar (ffmpeg varsa Opus 40 kbps, sessizlik kırpma, ses eşitleme; yoksa kopyalar) ve eksikleri raporlar. Yayın: çıktı mihenklabs.github.io deposunda
  `tilmiz-tecvid-ses/` gibi bir klasöre, sonra `app.config.json sesUrl`; yalnızca imzalı izin ve kullanıcı onayıyla. Paket gelince: ayet, okunuş ve harf
  sorularında “Hâfızdan dinle”, okunuş derslerinde “iki okuyuşu dinle, hangisi doğru?” soruları kendiliğinden açılır; Hakkında'da okuyan ve lisans görünür.

### 3. düzenleme (17 Aralık 2026, kullanıcı geri bildirimi)
- **Kur’an’ı okumayı öğren (Elifbâ)**: ilk bölüm (`elifba`, 9 ders: harfler, bitişik yazılış, harekeler, cezm/şedde, tenvin, uzatma ve Mushaf işaretleri;
  `data/elifba.json`). Ayrı başlangıç yolu: açılışta “Henüz değil” → Elifbâ, “Evet” → ilk tecvid dersi (`S.elf`, `FIRST_TJ` her zaman açık).
  Sesler: harf adı `harfad:X`, hece `hece:بَ` (kullanıcı kaydeder: `node tools/ses-kayit.mjs` → `ham/kayit/*.webm`, liste öncelik 5); kelimelerde hâfız.
- **Sorularda doğru/yanlış yazısı ve sayaç yok**; arka planda soru türü başına ustalık `S.ms` (doğruda +%12 kalan yol, yanlışta −%25).
  Bölüm yüzdesi = dersleri bitirmek %50 + pratik ustalığı %50 (`secPct`). **Antrenman → Pratik**: her bölümün ayrı pratiği, Kur’an’dan oku
  (eski renkli okuma; kelimeye dokununca altında baloncuk, en üstte Dinle), Kuralı bul, Durak işaretleri. Ayeti oku ve karışık okuma kaldırıldı.
- Dersler: bölümler dokununca açılır (çubuk/sayı yok). Gelişim: takvim, dersler, ilerleme tablosu, rozetler (hepsi açılır). Sözlük düğmesinde 📖.
- **Mushaf sekmesi** (4. sekme): Kur’an’ın tamamı (`data/mushaf.json`: Tanzil metni + Tanzil üstverisi sayfa/cüz/hizb, `kaynak/tanzil-meta/quran-data.xml`,
  `node tools/mushaf-import.mjs`); tembel yüklenir (`DATA_LAZY`, sitede ayrı dosya). Kaldığı sayfa `S.mp.p`, işaretler `S.mp.bm`, yazı boyu, isteğe bağlı tecvid renkleri.
  18 Aralık: sayfalar uç uca (kaydırdıkça eklenir/çıkarılır), iki parmakla büyütme (`--mz`, `S.mp.z`), sağa/sola sürükleme bir sayfa;
  tek küçük ☰ düğmesi → Git (Sure · Cüz → 4 hizb (Türkiye kullanımı: Tanzil'in 8 çeyreğinden ikişer) · Sayfa) · İşaretler · Menü; kelimeye işaret + not (`S.mp.bm` {i, w, note}).
- **Kelime sesleri**: `tools/ses-kelime.mjs liste` (derslerdeki kelimeler, `kelime:S:A:i-j`) → `tools/ses-kelime.py` (Whisper small, Tilmiz'in
  .venv-tts ortamı) → `ham/kelime-zaman.json` → `node tools/ses-kontrol.mjs <ham> --kelime` (kulakla düzelt; parça sunucuda ffmpeg ile kesilir,
  VBR MP3'te tarayıcı saniyeyi yanlış bulduğu için); önizleme paketteki işlemin aynısı (`tools/ses-filtre.mjs`: sessizlik kırpma + loudnorm), VBR MP3 kaynaklar
  bir kez `ham/wav/SSS.wav`'a çözülür (Tilmiz'in yöntemi). Ölçüldü: önizleme = paket (süre birebir, benzerlik ≥0,99) → `--uygula <ham>/kelime` → `ses-paketi.mjs ayet,kelime,kayit` (klasörler virgülle).

### Yayın öncesi 1. aşama (20 Aralık 2026, Proje Yöneticisi iş listesi D:\Claude\gorevler-tilmiz-2026-12-19.md)
- **Soru yazma kuralları** (bütün soru türleri): işaretli soruda işaret gerçekten çizilir (`hlHtml` → `.hl`); şıklarda eş anlamlı, birbirini kapsayan
  ya da ikisi de doğru sayılabilecek şık olmaz: `CLASH` listesi (`opts4` uygular; kezâlik başka işaretin yanlış şıkkı olmaz, ârız/lîn ve
  “2 hareke”/“durunca 2-4-6” birlikte çıkmaz, Türkiye’de “Durmak gerekir”/“Dur”…). Yeni soru türü yazarken CLASH’e ekle; test bütün bankayı tarar.
- Kayıt güvenliği (Osmanlıca’dan): okunamayan kayıt `-okunamadi-<zaman>` anahtarına taşınır; K1 kalıcı “Yeniden dene” uyarısı; `storage.persist`;
  Ayarlar’da kayıt ve köken boyutu. Android yedeği: `natBackup` kaydı gzip’leyip (`gzPack`, Tilmiz’den) PlanBridge ile SharedPreferences’a yazar;
  yerel kayıt boşsa (yeni köken, silinmiş veri) kendiliğinden geri yüklenir. **Yeni AAB gerekir** (caps backup:1).
- Basılı tutarak sıfırlama (`holdButton`), Diğer uygulamalarda simge, O7 izin yolu (`notifPath`), A5 ekran testi linkbtn/ib/fold da ≥44 px.
- T1 ses paketi kaldığı yerden iner (önbellekteki dosya atlanır, 4 paralel, eskiler sonra silinir; `S.sesP` → “x/y hazır · Devam et”);
  T2 kayıt çalınamazsa uyarı (`SES.onfail`); T3 Kur’an’dan oku baloncuğunda her kural kendi harfi altı çizili kelimeyle; T4 yarım ders
  (`S.q`, ekrandaki soru dahil) yenilenince aynı soruya döner; T5 kelimeler klavyeyle (Enter/Escape); T6 baloncuk sığar, yeniden konumlanır.
- Soru metni artık kartın üstünde okunaklı başlık (eskiden 12 px etiket ayetin üstüne taşıyordu); sözlük düğmesinde yalnız 📖.
- Elifbâ sesleri ElevenLabs (Mazen Lawand, eleven_multilingual_v2): `tools/tts-elifba.mjs uret <ses>` normal hızda `ham/el/` (harfad_NN: harekeli Arapça ad, hece_NN_u/e/o: tek hece);
  kullanıcı kararı (20 Ara): Tilmiz ailesinde seslendirme %85 hızda → `ses-paketi.mjs … --atempo el=0.85` (perde korunur, ek kredi yok).
  Paket yerelde 967 kayıt (D:/Tilmiz/tilmiz-tecvid-ses); **yayınlanmadı**: ses paketleri Tilmiz ailesinin işleri bitince birlikte yayınlanacak (kök sitede hâlâ 854).

### Yayın öncesi 2. aşama: öğrenme sistemi (20 Aralık 2026)
- **Ortak modüller** (Osmanlıca 60423ca, değiştirmeden kopyalanır): `src/mastery.js` (Leitner; üç ayrı günde doğru = öğrenildi; oturumda doğru
  bilinen tekrar sorulmaz) ve `src/progress.js` (Gelişim tablosu). Derlemede tecvid → ses → mastery → progress → notify → nudge → app.
  Kayıtta `S.m`; anahtar `u:<ders birimi anahtarı>` (`lessonKeys`), durak işaretinde `u:vk:<id>`. `.pgh .hl` Tecvid’in vurgu sınıfıyla çakışmasın diye ayrı biçimli.
- **Tek Pratik**: yalnızca bitirilen (atlanmamış) derslerin birimleri; yalnızca yeni ya da tekrar zamanı gelen birim sorulur (`practiceQ`); kalmayınca
  “Bugünlük yeter”. Kur’an’dan oku, Kuralı bul, Durak işaretleri ayrı kalır. Bölüm pratikleri ve `S.ms` yüzdesi kalktı (rozetler MS özetini kullanır).
- **Günün planı** (Dersler üstü `dayPlan`): tekrarlar ≥6 ise ve bugün <15 soru çözüldüyse Tekrar (Pratik), değilse sıradaki ders; ikisi de yoksa “Bugünlük yeter”.
- **İlk açılış**: “Harflerin okunuşunu biliyorum” (Harfler 1–4 atlanır: `skip`, başarı ve rozet sayılmaz) ve “Kur’an okumayı biliyorum” (Elifbâ geçilir, h1).
- **Gelişim**: ayrı Dersler ve İlerleme tablosu yerine `Progress.render`: bölüm başına x/y ders, öğrenildi/çalışılıyor/tekrar zamanı, içinde dersler.
- **Mushaf**: üst çubuk kalktı; ☰ → Git · İşaretler · Tecvid renkleri (her biri sabit boyutlu kendi paneli; Git’in başında “Şu an”, yazı boyu Sayfa’da);
  sure listesi sade; cüzler 3 sütun kayar; kısa dokunuş bir şey yapmaz, basılı tutunca (480 ms) kelimenin kuralları + 🏷️/🔖 işaret + 📝 not;
  tecvid renkleri sınıf sınıf açılıp kapanır ve renk seçilir (`S.mp.tjc`, `mshStyle` CSS değişkenleriyle).

### Kendi kökeni (20 Aralık 2026, organizasyon taşıması)
- Uygulama adresi **https://tilmiz-tecvid.github.io/** (depo tilmiz-tecvid/tilmiz-tecvid.github.io; origin iki push adresli, eski mihenklabs/tilmiz-tecvid de aynı sürümü yayınlar).
  `app.config.json siteUrl` → canonical, TWA host (`tilmiz-tecvid.github.io`) ve start_url (`/`); sitede `.well-known/assetlinks.json` (`fingerprints`: Play imza 7C:7B…EB, yükleme 9E:45…E9).
  Google Digital Asset Links API ile doğrulandı. `integrate.mjs` her derlemede build.gradle hostName/launchUrl ve strings.xml assetStatements’ı eşitler.
- Ses paketi mihenklabs.github.io/tilmiz-tecvid-ses/’te kalır; yeni kökenden CORS ile iner (Access-Control-Allow-Origin: *), denendi.
- Android 0.3.0 (300): yedek köprüsü (caps backup:1) ve yeni host. **AAB henüz üretilmedi**: ailenin son tek imzasında (aab.ps1), Play yüklemesini Proje Yöneticisi yapar.
  Yeni kökende yedeğin kendiliğinden geri yüklenmesi imzalı APK ile cihazda/öykünücüde denenecek (debug imzası assetlinks’te olmadığı için postMessage kanalı açılmaz).

### Eski adresten ilerleme kurtarma (24 Aralık 2026, yöntem Tilmiz Arapça'dan)
- `src/pwa/kurtar.html` iki adreste de yayımlanır. Uygulama (yalnız tilmiz-tecvid.github.io'da; boş kayıtta Dersler'de, her zaman Ayarlar'da) “Eski ilerlememi geri getir” →
  aynı sekmede eski adresin kurtar.html#don-<anahtar> sayfası kaydı AES-GCM ile şifreler → `/#geri-<paket>` ile döner (`recoveryURL`, `receiveTransfer`, `applyOldRecord`).
  Anahtar tek kullanımlık, 5 dk. İki tarafta ilerleme varsa sorulur; mevcut kayıt `-aktarim-oncesi-<zaman>` anahtarına kopyalanmadan üstüne yazılmaz. Eski kayıt silinmez.
- **Eski depo arşivlenir ya da eski Pages kapanırsa** kurtar.html kök sitede `tilmiz-tecvid/kurtar.html` olarak kalmalı; yoksa kurtarma çalışmaz.
- “Boş kayıt” (`localEmpty`/`hasLearning`, notify.js) artık ustalık ve Mushaf işaretlerini de ilerleme sayar (Android yedeği de bunu kullanır).
- Ekran testi `kutu` denetimi: öğe, en yakın kenarlıklı kutusundan yana taşarsa hata.

## Sıradaki iş
**`YAPILACAKLAR.md`**: 2. düzenleme 10 Aralık 2026'da yapıldı; kalanlar orada “Kalanlar” başlığında (ses izni kullanıcı kararı bekliyor).

## Durum (9 Aralık 2026)
- ✅ İlk sürüm 0.1.0, testler geçiyor, tarayıcıda (375 px) kontrol edildi.
- ✅ GitHub: `mihenklabs/tilmiz-tecvid` (herkese açık), Pages Actions ile → https://mihenklabs.github.io/tilmiz-tecvid/ (main'e her push yayınlar; iş akışı testleri de çalıştırır).
- ✅ Play (kullanıcı kararı: TWA + dahili test, yalnızca kullanıcı): Play Console, Mihenk Labs hesabı (altuncumeren@gmail.com), uygulama
  "Tilmiz Tecvid" (kimlik 4973580583758431952), paket `io.github.mihenklabs.tilmiztecvid`, dahili test 0.1.0 (100) yayında, test listesi
  "Osmanlıca dahili test" (1 kişi, kullanıcının kendisi). Katılım: https://play.google.com/apps/internaltest/4700996555462457412
  Mağaza girişi, içerik derecelendirmesi vb. tamamlanmadı (dahili test için gerekmiyor; uygulama "unreviewed" geçici adla görünür).
- Android: proje `D:\Tilmiz\Android\tilmiz-tecvid-twa` (D:/Tilmiz/Android/bw/gen.mjs ile `dist/twa/twa-manifest.json`'dan üretildi; imza ortam değişkenleriyle).
  İmza: Tilmiz'in yükleme anahtarı (D:\Tilmiz\tilmiz-imza\tilmiz-upload.keystore, takma ad tilmiz; şifre yalnızca kullanıcıda).
  Play uygulama imza SHA-256: 7C:7B:59:44:AB:F3:10:CD:D4:2C:E0:B7:CA:AD:42:F0:CF:41:43:A6:D7:D4:D2:CD:25:B5:B9:68:17:3B:4B:EB;
  yükleme: 9E:45:…:E4:E9. İkisi kök sitede (D:\Tilmiz\mihenklabs.github.io, `.well-known/assetlinks.json`, commit 757f7f6).
- Güncelleme: web değişikliği için yalnızca commit + push (TWA siteyi açar, Play'e yükleme gerekmez). Android kabuğu değişirse
  package.json sürümünü artır, kullanıcı `toolsndroidab.ps1` çalıştırır (şifreyi o girer), .aab'yi Play'e kullanıcı sürükler
  (panel tarayıcısı dosya seçemiyor), sürüm notu + "Kaydet ve yayınla" Claude'da. Play beyan/koşul onayları kullanıcıya sorulur.
- Fikirler: ses paketi (izinli hâfız kaydı), dinle düğmeleri, Tilmiz'deki kalıcı ekran testi, mağaza görselleri, temkin medi ve diğer cüzler,
  Türkiye mushafı yazımıyla (Diyanet) çalışma seçeneği (lisanslı kaynak gerekir).

## Kullanıcının kendisinin yapması gerekenler
Yayın kararı, GitHub deposu ve Play kaydı, imza anahtarının saklanması, içeriğin bir hocaya kontrol ettirilmesi.

## Mihenk Labs ortak kuralları

_Kullanıcının talimatıyla Proje Yöneticisi oturumu yazdı (14 Aralık 2026). Tüm Mihenk Labs projelerinde aynıdır; değiştirmek için kullanıcıya sor._

1. **Yayın:** Değişiklikler yayınlanabilir (main'e push, GitHub Pages, Play dahili test). Ancak Play'de **kapalı test, açık test veya üretim** sürecini kullanıcı onay vermeden başlatma ya da bir üst kanala taşıma.
2. **Klasörler:** Projeler `D:\Claude\` altında toplanıyor; eski `D:\` yolları gizli bağlantı (junction) ile çalışır. `D:\` köküne yeni klasör/dosya açma; geçici işler `D:\Claude\tmp`.
3. **Gizli bilgiler:** Şifre, anahtar ve imza parolaları hiçbir dosyaya yazılmaz; imza şifresini kullanıcı girer.
4. **Bildirimler:** Günde en fazla 1–2, 21:00–08:00 arası sessiz.
5. **Koordinasyon:** Proje Yöneticisi oturumu portföyü takip eder ve kullanıcının isteğiyle görev iletir. Görevi bitirince ona kısa özet gönder. Talimat dosyası, izin ayarı veya test süreci başlatma gibi konularda yine kullanıcıya sor.
6. **Bilgi paylaşımı:** Başka projelere de yarayacak bir özellik, araç veya karar çıkarsa özetinde belirt.
7. **Hoca onayı yok:** İçerik için hoca/uzman kontrol paketi hazırlanmaz.
