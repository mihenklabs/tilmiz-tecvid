# Tilmiz Tecvid 0.3.0 (300) imzalı aday: öykünücü denemesi (20 Aralık 2026)

Ortam: Android öykünücüsü (API 36, google_apis x86_64), Chrome. İmzalı APK `dist/twa/tilmiz-tecvid.apk` (yükleme anahtarı 9E:45…E9).
Sayfa denetimi Chrome uzaktan hata ayıklama (CDP) ile; düğmeler gerçek dokunuş ya da sayfadaki düğmeye tıklama ile.
Ekran görüntüleri: `D:\Claude\tmp\tecvid-kanit\` (depo dışı).

| # | Deneme | Sonuç | Kanıt |
|---|---|---|---|
| 1 | Eski 0.1.0 (100, Play dahili sürümü) kuruldu | Tam ekran, eski adres (mihenklabs.github.io/tilmiz-tecvid/), köprü yok | 1-eski-0.1.0-tam-ekran.png |
| 2 | Eski sürümde ilerleme | h1 bitti, h2’de 3 doğruyla yarım (S.q = L:h2), Mushaf 1. sayfa 1. kelimeye “öykünücü notu” | CDP çıktısı |
| 3 | Ayarlar → Yedek dosyası al | İndirilenler’e `tilmiz-tecvid-yedek-2026-12-20.json` (2 KB); içinde ders, yarım ders, işaret | 2-eski-disa-aktarma.png |
| 4 | 0.3.0 eskinin üstüne kuruldu (silmeden) | Tam ekran (adres çubuğu yok: assetlinks doğrulandı), yeni adres tilmiz-tecvid.github.io, köprü caps backup:1, service worker etkin; yeni kökende yerel kayıt boş (beklenen) | CDP çıktısı |
| 5 | Ayarlar → Yedeği geri yükle (Android dosya seçici) | “Yedek geri yüklendi.”; h1 bitti, h2 yarım (ekrandaki soru dahil), işaret ve not geri geldi | 3-yeni-dosya-secici.png |
| 6 | İkinci açılış (uygulama kapatılıp açıldı) | Yarım ders aynı soruya döndü (Duhâ 11, işaretli harf görünür); yerel kayıt korundu | 4-yeni-yarim-ders-donus.png |
| 7 | Android yedeği: site verisi silindi, uygulama kapatılıp açıldı | “Önceki ilerlemen bu telefondaki yedekten geri yüklendi.”; ders, yarım ders, işaret geri | 5-android-yedekten-geri-yukleme.png |
| 8 | **Bulunan hata** (düzeltildi, 879fb91) | Yedek gelmeden sayfa gizlenince boş kayıt yedeğin üstüne yazılıyordu → artık boş kayıt yalnızca bilerek sıfırlamada yazılır; düzeltmeden sonra 7. deneme geçti | test “boş kayıt yedeğin üstüne yazılmaz” |
| 9 | T1: indirmede ağ kesildi (wifi + veri kapatıldı) | “İndirme yarıda kaldı…”; düğme “100/854 hazır · Devam et”; 110 dosya önbellekte | 6-t1-ag-kesik.png |
| 10 | T1: ağ açıldı, Devam et | 744 dosya indi (önbellekteki 110 atlandı); bir dosya geçici ağ hatası verdi, ikinci Devam et’te yalnız 2 istek, paket hazır (854) | CDP: fetched 744, sonra 2 |
| 11 | T2: önbellekten kelime kaydı silindi, Dinle | “Bu kayıt çalınamadı. Ayarlar → Hâfız okuyuşu → Güncelle ile paketi onarabilirsin.”; komşu kayıt (1:2) çaldı | 7-t2-t3-t6-balon.png |
| 12 | T3/T6: Fâtiha 7 baloncuğu (412 px) | 8–328 px, yatay taşma yok; üç kuralın harfi altı çizili; son satır görünür (baloncuk alt menünün üstünde) | 7-t2-t3-t6-balon.png |
| 13 | T6: sekme taşması | Dersler, ders, Pratik, Gelişim, Ayarlar, Sözlük, Mushaf, Git ve Tecvid renkleri panellerinde yatay taşma 0 | CDP: hepsi 0/0 |
| 14 | Temiz kurulum (kaldır → kur → aç) | Tam ekran, yeni adres, köprü bağlı, “Başla” → Elifbâ 1. ders, Mushaf 3 sayfa yükledi, ses dizini (854) erişilebilir | 8-temiz-kurulum-mushaf.png |

Not: Eski 0.1.0’da Android yedek köprüsü yoktu; eski veri yeni kökene ancak yedek dosyasıyla taşınır (3–5). Sonraki sürümlerde köprü yedeği kökenden bağımsız çalışır (7).
Ses çalma (hoparlör) öykünücüde dinlenmedi; çalma dönüşleri (SES.play) ölçüldü.
