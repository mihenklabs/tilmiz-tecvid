# Tilmiz Tecvid – proje devir notu (Claude Code için)

Kullanıcıyla Türkçe konuş. Kardeş uygulama: Tilmiz (Arapça, `D:\ElifBe`, yayında mihenklabs.github.io/tilmiz). Oradaki dosyalara dokunma;
yapı ve mantık oradan uyarlandı. Diğer kardeş: TilmizOsmanlica (ayrı oturum/klasör).

## Uygulama
Türkçe konuşanlara Kur’an okumada tecvid kurallarını öğreten, ücretsiz, reklamsız, veri toplamayan PWA. Hedef kitle 7+.
Geliştirici Mihenk Labs. Lisans GPL-3.0-or-later. Şifre ya da anahtarlar asla dosyalara yazılmaz.

### Depo yapısı
- `src/index.html` (şablon), `src/style.css`, `src/app.js` (arayüz ve öğrenme motoru), `src/tecvid.js` (tecvid çözümleyici, `TJ`),
  `src/ses.js` (ses paketi altyapısı, `SES`). Derlemede tecvid → ses → app sırasıyla tek betik olur. Veri `DATA("ad")` ile okunur.
- `data/*.json`: `quran` (Tanzil metni), `kurallar` (30 kural: ad, grup, ders, kısa açıklama, şık olarak kullanılacak yanlış kurallar `sec`),
  `ornekler` (193 doğrulanmış örnek: [kural, "sure:ayet", kelime]), `dersler` (4 grup, 23 ders: adımlar `adim`, sorular `sor`, üretilen sorular `gen`),
  `harfler` (17 mahreç, 28 harf, sıfat grupları), `vakif` (Medine ve Türkiye mushafı işaretleri, sekte yerleri).
- `app.config.json`: ad, kısa ad, geliştirici, GitHub kullanıcısı/depo (`tilmiz-tecvid`), paket kimliği, iletişim, `sesUrl` (boş).
  Metinlerde `{{APP_NAME}}`, `{{SES_URL}}` vb. yer tutucular derlemede doldurulur.
- `tools/build.mjs` → `dist/tilmiz-tecvid.html` (tek dosya, yazı tipleri gömülü) ve `dist/site/` (PWA, içerik özetli dosya adları, otomatik sürümlenen service worker).
  `tools/quran-import.mjs` (Tanzil → data/quran.json), `tools/fonts.mjs` (@fontsource → src/fonts), `tools/icons.mjs` (PNG simgeler), `tools/serve.mjs` (yerel sunucu, 8095; launch.json "site").
- `test/`: node:test + jsdom (27 test). `npm test` derler ve çalıştırır; `.githooks/pre-commit` commit öncesi çalıştırır (`git config core.hooksPath .githooks` yapıldı).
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

### Özellikler (jsdom testleriyle denendi)
- Dört sekme: Çalış / Dersler / Pratik / Gelişim; ⚙ Ayarlar.
- Öğe bazlı yıldızlı aralıklı tekrar (Tilmiz ile aynı kurallar: kutu 1–8, 1–4★, aralıklar 1 dk … 60 gün; doğru bilinen o gün sorulmaz, yanlış/“Bilmiyorum”
  bir kademe düşer ve 3 soru sonra yeniden gelir). Öğeler (~330): elle yazılmış sorular, üretilen sorular (harf mahreci, sıfat grubu, nûn kuralı, kamerî/şemsî, vakıf işareti)
  ve örnekler (ayette işaretli yer → hangi kural; şıklar kuralın `sec` listesinden, aynı yerde doğru olamayacak kurallar).
- Yeni bilgiler yalnızca açılmış derslerden, günlük sınır (varsayılan 8) ile gelir. Ders alıştırması (8 soru, 6/8 geçer) bilgileri tekrara ekler.
- Dersler sırayla açılır; Ayarlar → “Dersleri sırayla aç” kapatılabilir.
- Günlük plan (tekrar, yeni bilgi, ders/pratik) ve “Ne çalışayım?”; XP (günlük hedef), seri, 53 rozet; yedekle/geri yükle (JSON dosyası); sıfırla; tema.
- Pratik: Renkli okuma (Fâtiha + Amme; grup düğmeleri; kelimeye dokununca kurallar), Kuralı bul (grup seçimli), Vakıf işaretleri, Harf bilgisi.
- Ses: cihaz TTS'i kullanılmaz, uygulama sessiz çalışır. `src/ses.js` ileride ses paketi için hazır (index.json + dosyalar, Cache Storage
  `tilmiz-tecvid-ses-v1`; anahtarlar `ayet:s:a`, `harf:X`). `sesUrl` doldurulunca Ayarlar'da indirme düğmesi çıkar; dinle düğmeleri henüz arayüze eklenmedi (SES.has ile eklenecek).

## Durum (8 Aralık 2026)
- ✅ Yerelde çalışan ilk sürüm 0.1.0, testler geçiyor, tarayıcıda (375 px) kontrol edildi.
- ⏳ Yayın (GitHub deposu `mihenklabs/tilmiz-tecvid`, Pages, Play) yalnızca kullanıcının ayrıca onayıyla.
- Fikirler: ses paketi (izinli hâfız kaydı), dinle düğmeleri, Tilmiz'deki kalıcı ekran testi, mağaza görselleri, temkin medi ve diğer cüzler,
  Türkiye mushafı yazımıyla (Diyanet) çalışma seçeneği (lisanslı kaynak gerekir).

## Kullanıcının kendisinin yapması gerekenler
Yayın kararı, GitHub deposu ve Play kaydı, imza anahtarının saklanması, içeriğin bir hocaya kontrol ettirilmesi.
