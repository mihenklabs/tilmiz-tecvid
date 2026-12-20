# Tilmiz Tecvid ses paketi: son sürüm ve toplu yayın

## Paketin yeri

| Ne | Yol | Kayıt | Sürüm |
|---|---|---|---|
| **Son paket (yayınlanacak)** | `D:\Tilmiz\tilmiz-tecvid-ses\index.json` (+ `f\`, `LISANS.md`) | **967** | `ea83c957a6` |
| Yayındaki paket | `D:\Tilmiz\mihenklabs.github.io\tilmiz-tecvid-ses\` → https://mihenklabs.github.io/tilmiz-tecvid-ses/ | 854 | `32dd441a77` |
| Eski kopya (kullanma) | `D:\Claude\Tilmiz\tilmiz-tecvid-ses\` | 542 | `f29684ba41` |

Not: `D:\Tilmiz\tilmiz-tecvid-ses` ile `D:\Claude\Tilmiz\tilmiz-tecvid-ses` **ayrı klasörlerdir** (junction değil). G4 denetimi eski kopyaya baktığı için 542 saydı.

967 kayıt: 591 ayet + besmele, 262 ders kelimesi (kullanıcı dinleyip onayladı), 113 Elifbâ sesi (29 harf adı `harfad:X`, 84 hece `hece:بَ`).
Elifbâ sesleri ElevenLabs (Mazen Lawand, eleven_multilingual_v2) ile normal hızda üretildi; paketlemede `atempo=0.85` ile %85’e yavaşlatıldı (aile kararı).

## Yeniden kurmak (gerekirse)

```bash
export FFMPEG=".../ffmpeg.exe"; H=D:/Tilmiz/tilmiz-tecvid-ses-ham
node tools/ses-paketi.mjs $H/ayet,$H/kelime,$H/el D:/Tilmiz/tilmiz-tecvid-ses \
  --okuyan "Aaqib Azeez" --lisans "CC0 1.0 / CC BY-SA 4.0" --kaynak $H/kaynak-paket.json --atempo el=0.85
```
Sonra `npm test` (test/ses.test.mjs paketteki ayetleri denetler).

## Toplu yayın adımları (Tilmiz ailesinin işleri bitince, kullanıcı/Proje Yöneticisi kararıyla)

1. Kök depoda eski paketi kaldırıp yenisini koy:
   ```bash
   cd D:/Tilmiz/mihenklabs.github.io
   git rm -rq tilmiz-tecvid-ses && cp -r D:/Tilmiz/tilmiz-tecvid-ses tilmiz-tecvid-ses && git add -A tilmiz-tecvid-ses
   git commit -m "Tilmiz Tecvid ses paketi: 967 kayıt (Elifbâ harf adları ve heceler, %85)" && git push
   ```
2. Pages yayınından sonra doğrula: `https://mihenklabs.github.io/tilmiz-tecvid-ses/index.json` → 967 kayıt, `ver` = `ea83c957a6`;
   `Origin: https://tilmiz-tecvid.github.io` ile `Access-Control-Allow-Origin: *`.
3. Uygulamada değişiklik gerekmez (`sesUrl` aynı). Kullanıcılar Ayarlar → Hâfız okuyuşu → Güncelle ile yalnızca yeni dosyaları indirir (T1: önbellekteki dosyalar atlanır).
4. Mağaza/Play metninde Elifbâ seslerinden ancak bu yayından sonra söz edilir.
