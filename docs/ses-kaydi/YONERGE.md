# Tilmiz Tecvid: hâfız kaydı yönergesi

Bu belge, uygulamada “Hâfızdan dinle” düğmelerinde çalacak kayıtlar için hazırlandı. Hâfıza ve kaydı ayarlayan kişiye verilir.
Kaydedilecek dosyaların tam listesi: `liste.md` (yazdırmak için) ya da `liste.csv` (Excel/Sheets). İzin metni: `IZIN.md`.

## Kim, nasıl okusun
- **Rivayet:** Hafs an Âsım (Türkiye’deki ve uygulamadaki okunuş).
- **Üslup:** Öğretici, ağır ve açık bir okuyuş (tahkik ile tedvir arası). Makam ve süsleme gerekmez; her harf ve kural net duyulsun.
  Uygulamanın kitlesi tecvide yeni başlayanlar, 7 yaş ve üstü.
- **Uzatmalar bütün kayıtlarda aynı olsun:** tabîî med 2 hareke; muttasıl ve munfasıl 4 hareke (ya da baştan seçilen 4–5, ama hep aynı);
  lâzım med 6 hareke; ayet sonundaki ârız ve lîn medleri 4 hareke. Seçilen süre bir kez not edilip hep ona uyulsun.
- **Ayet sonlarında durulur** (vakıf kuralları: son harf sakin, tenvinde elif, yuvarlak ة h). Ayet içinde nefes almak gerekirse uygun bir durak işaretinde
  durulup devam edilir; tekrar başlarken kelime yarıda kalmasın.
- **Sekte** yerlerinde (Kıyâme 27 “مَنْ ۜ رَاقٍ”, Mutaffifîn 14 “بَلْ ۜ رَانَ”) sekte yapılsın.

## Kayıt ortamı ve cihaz
- Sessiz, yankısız bir oda (halı, perde, dolap içi kıyafetler yankıyı keser). Klima, buzdolabı, trafik sesi olmasın.
- Telefonun ses kaydedicisi yeterli. Telefon ağızdan 15–20 cm uzakta, hafif yanda dursun (nefes sesi doğrudan çarpmasın). Uçak modu açık.
- Her kayıtta aynı yer, aynı mesafe, aynı ses yüksekliği. Bağırmadan, doğal sesle.
- Biçim: telefonun kendi biçimi (m4a) uygundur; mp3, ogg ya da wav da olur. Mümkünse mono, 44.1/48 kHz.

## Dosyalar
- **Her dosyaya bir ayet** (ya da listedeki bir satır). Kaydın başında ve sonunda yarım saniye sessizlik bırakılsın; öksürük, “e…”, konuşma olmasın.
- **Dosya adı listedeki gibi olmalı**, uzantı serbest: örneğin `ayet_113_002.m4a`, `besmele.m4a`, `harf_017.m4a`, `okunus_009.m4a`.
  (Ad yanlışsa araç o dosyayı tanımaz ve raporlar; yeniden adlandırmak yeterli.)
- Surelerin 1. ayetleri **besmelesiz** okunur; besmele bir kez, `besmele` dosyası olarak kaydedilir (Fâtiha 1 hariç: orada besmele ayettir).
- Hatalı bir kayıt aynı adla yeniden kaydedilip eskisinin yerine konur.

## Öncelik sırası
1. **Öncelik 1 (165 dosya):** besmele, Fâtiha ve Duhâ’dan Nâs’a kısa sureler (93–114). Bunlar gelince uygulamada ses başlar.
2. **Öncelik 2 (407 dosya):** Nebe’den Leyl’e (78–92).
3. **Öncelik 3 (63 dosya):** ders okunuşları (`okunus_…`: dersteki kelime gruplarının tecvidli okunuşu, listede “doğru okunuş” yazılı) ve harf sesleri
   (`harf_…`: üstünlü hemzeden sonra sakin harf, ör. أَبْ; harfin çıktığı yer duyulsun).
4. **Öncelik 4 (isteğe bağlı, 35 dosya):** `okunus_…_yanlis`: aynı kelime grubunu **bilerek yanlış**, listede yazılan hatayla okumak. Uygulamada
   “yanlış okunuş” diye etiketlenip “hangisi doğru?” alıştırmasında kullanılır. Hâfız istemezse atlanır.

## Teslim
- Dosyalar bir klasörde toplanır (USB, Google Drive vb.). Kayıtlar **yalnızca imzalı izin metniyle birlikte** kullanılır.
- Klasör geliştiricinin bilgisayarında `D:\Tilmiz\tilmiz-tecvid-ses-ham` gibi bir yere konur; `node tools/ses-paketi.mjs <klasör>` paketi hazırlar
  ve eksik, fazla ya da adı tanınmayan dosyaları raporlar. Paketin yayınlanması ayrı bir adımdır ve geliştiricinin onayıyla yapılır.
