# Play Console beyanları: cevap taslağı (Tilmiz Tecvid)

Taslak; Console'u kullanıcı doldurur. Cevaplar uygulamanın bugünkü davranışına göredir (24 Aralık 2026, sürüm 0.3.0, adres https://tilmiz-tecvid.github.io/).
Davranış değişirse (ör. konuşma tanıma modeli, sunucu, form) bu belge güncellenmeli.

## Uygulama içeriği
- **Gizlilik politikası:** https://tilmiz-tecvid.github.io/privacy.html
- **Reklamlar:** Hayır, reklam içermiyor.
- **Uygulama erişimi:** Bütün işlevler kısıtlama olmadan kullanılabilir (giriş yok).
- **Hedef kitle ve içerik:** Yaş grupları: 6–8 (uygulama 7+ için tasarlandı), 9–12, 13–15, 16–17, 18 ve üzeri. Çocuklar hedef kitlede olduğu için
  **Aileler Politikası** geçerli: reklam yok, üçüncü taraf SDK yok, veri toplanmıyor; bunu taahhüt et. “Öğretmen Onaylı” programına başvurma: Hayır.
- **Haber uygulaması:** Hayır. **COVID-19 izleme:** Hayır. **Devlet uygulaması:** Hayır. **Finansal özellikler:** Yok. **Sağlık:** Yok.
- **İzinler (Android paketi):** `POST_NOTIFICATIONS` (isteğe bağlı hatırlatma), `RECEIVE_BOOT_COMPLETED` (telefon yeniden başlayınca hatırlatmaları
  yeniden kurmak). Mikrofon kullanılmaz (“Ayeti oku” kaldırıldı).

## Veri güvenliği
- **Uygulamanız, zorunlu kullanıcı verisi türlerinden herhangi birini topluyor ya da paylaşıyor mu?** Hayır.
  - Gerekçe: İlerleme ve ayarlar yalnızca cihazda (tarayıcı depolaması) tutulur; hiçbir sunucuya gönderilmez. Ses kaydı yapılmaz.
    Play uygulaması ilerlemenin sıkıştırılmış bir kopyasını kendi cihaz deposunda (SharedPreferences) tutar; bize gönderilmez. Paket `allowBackup=true`:
    kullanıcının Google cihaz yedeği açıksa Android bu kopyayı onun kendi Google hesabına yedekleyebilir (geliştirici erişemez; gizlilik sayfasında yazılı). Hatırlatma saati cihazda hesaplanır.
    Ses paketi ve uygulama dosyaları sitemizden indirilir; bu indirme kullanıcı verisi göndermez. Analiz, kilitlenme raporu, reklam SDK'sı yok.
  - Not: Tilmiz'deki “Bize ulaşın” formu Tecvid'de yok (yalnızca e-posta bağlantısı). Form eklenirse bu cevap değişir.
- **Aktarımda şifreleme:** Veri toplanmadığı için soru çıkmayabilir; çıkarsa: Evet (bütün bağlantılar HTTPS).
- **Veri silme talebi:** Hesap yok; veri cihazdadır. Ayarlar → Sıfırla ilerlemeyi ve Android kopyasını sıfırlar; tarayıcıdaki bütün kayıt site verisi temizlenince silinir
  (uygulamayı kaldırmak Chrome'daki kaydı her zaman silmez).

## İçerik derecelendirmesi (IARC anketi)
- Kategori: **Referans, Haberler veya Eğitim**.
- Şiddet, cinsellik, uyuşturucu, alkol, tütün, kumar, korku, küfür, ayrımcılık: **Hayır** (hepsi).
- Kullanıcılar arası etkileşim / içerik paylaşımı: **Hayır**. Konum paylaşımı: **Hayır**. Dijital satın alma: **Hayır**.
- Beklenen sonuç: IARC 3+ / PEGI 3 / USK 0 (Tilmiz ve Osmanlıca ile aynı).
- Not: Dinî içerik (Kur’an metni ve okunuşu) bir derecelendirme sorusu değildir; açıklamada belirtmek yeterli.

## Mağaza girişi
- Metinler: `docs/magaza-metinleri.md`. Görseller: `store/` → `play-icon-512.png` (512×512), `feature-graphic-1024x500.png`,
  `screenshots/*.png` (1080×1920, 9:16).
- Ülkeler: Tilmiz'deki gibi Türkiye (+ istenirse Birleşik Krallık).

## Kapalı test ve üretim (ileride, kullanıcı kararı)
Kişisel geliştirici hesabı: üretime başvurmadan önce en az 12 testçiyle 14 günlük kapalı test. Tilmiz'in kapalı testini tamamlamış 12 kişilik
Google Grubu Tecvid'in kapalı test kanalına da eklenebilir (Proje Yöneticisi notu).
