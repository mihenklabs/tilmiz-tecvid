# data/quran.json – lisans notu

Bu dosya **GPL kapsamında değildir**. Uygulamanın geri kalanıyla yalnızca bir arada dağıtılır
(GPL-3.0 md. 5'teki "toplu eser"); kaynağının koşullarına tabidir.

- Kaynak: Tanzil Project, **Tanzil Quran Text (Uthmani, Version 1.1)**, <https://tanzil.net>
  (indirme: tanzil.net/download, Uthmani, durak ve secde işaretleri açık, tatvil açık, `sura|aya|text`; 8 Aralık 2026).
- Lisans: Creative Commons Attribution 3.0. Koşullar: metin değiştirilmeden kopyalanır ve dağıtılır;
  kaynak (Tanzil Project) açıkça belirtilir ve tanzil.net'e bağlantı verilir; telif bloğu metni içeren dosyalarda korunur
  (`quran.json` içindeki `src.notice` alanı, telif bloğunun tamamıdır).
- Alınanlar: Fâtiha ve Amme cüzünün (78–114) bütün ayetleri ile ders örnekleri için birkaç tek ayet (`x`). Her ayet
  Tanzil'deki satırın aynısıdır; `tools/quran-import.mjs` ile üretilir. Tanzil metni, surelerin (Fâtiha ve Tevbe dışında)
  ilk ayetinin başına besmeleyi ekler; uygulama besmeleyi yalnızca gösterirken ayrı satıra alır, metni değiştirmez.

Düzeltme gerekirse metni elle değiştirmeyin; Tanzil'in güncel sürümünü indirip `node tools/quran-import.mjs <dosya>` çalıştırın.
**Mushaf sekmesi:** Kur’an’ın tamamı aynı Tanzil metninden (6236 ayet, değiştirilmeden; `data/mushaf.json`, `tools/mushaf-import.mjs`).
Sayfa, cüz ve hizb bölümleri: Tanzil Quran Metadata 1.0 (tanzil.net), CC BY 3.0.

Tecvid renklendirmesi ve ders metinleri {{APP_NAME}}'in kendi içeriğidir (GPL-3.0-or-later).
