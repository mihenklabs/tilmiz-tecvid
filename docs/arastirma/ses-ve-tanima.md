# Kur’an sesi ve okuma doğrulama: araştırma (10 Aralık 2026)

Alt ajan araştırması; kaynak sayfalar o tarihte okundu. Hiçbir şey indirilmedi.

## 1) Ses kayıtları ve kelime zamanlamaları
| Kaynak | Koşul | Uygunluk |
|---|---|---|
| EveryAyah.com (Husary Muallim 128 kbps öğretici kıraat, Husary, Minşâvî, Alafasy, Ayman Swed) | Sitede lisans/koşul metni yok | belirsiz |
| tarteel-ai/everyayah (HF) | “Licensing of the individual recordings is not documented” | belirsiz |
| quran-align (cpfair/quran-align) | Veri CC BY 4.0, kod MIT; EveryAyah kayıtları için kelime başlangıç/bitiş (ms), Husary Muallim dahil 12 kârî | **uygun** (yalnızca zamanlama) |
| QUL (qul.tarteel.ai) | Kayıt başına “Licence status: Not yet confirmed”, hesap gerekir | belirsiz |
| Quran Foundation / Quran.com API, quranicaudio | Ham veriyi başkalarına sunmak yasak; depoya koymak yasak; kullanıcı cihazına koşullu indirme, geliştirici hesabı | barındırma uygun değil |
| QuranicAudio.com | Yalnızca kişisel kullanım | uygun değil |
| alquran.cloud | Kayıtlar kârîlerin telifinde, kişisel/eğitim kullanımı | belirsiz |

Sonuç: Ses dosyalarını kendi sunucumuzda barındırmak için açık izin bulunamadı. Seçenekler:
- Kayıt sahibinden (ör. Husarî öğretici kıraati yayıncısı/mirasçıları, EveryAyah) yazılı izin: ücretsiz, reklamsız, açık kaynak uygulamada yeniden dağıtım, cihazda çevrimdışı önbellek, atıf.
- Bir hâfızın uygulama için izinli kaydı (en temiz yol; lisansı biz belirleriz).
- Quran Foundation geliştirici hesabı ve koşulları (yalnızca kullanıcı cihazına indirme; dosyalar depoya konamaz).

## 2) Okumayı cihazda dinleyip doğrulama
| Model | Lisans | Tarayıcı | Düzey |
|---|---|---|---|
| tarteel-ai/whisper-tiny-ar-quran | Apache-2.0 | topluluk ONNX’i var | kelime, WER 7.05 |
| tarteel-ai/whisper-base-ar-quran (+ iqbalaesthetic/Basira web paketi) | Apache-2.0 | WASM int8 ~100 MB | kelime, WER 5.75 |
| **HisnLabs/tajweed-v2** | Apache-2.0 | ONNX int8 23 MB | fonem + kelime başına tecvid notu (med süresi, ğunne, ihfâ, iklâb, idğâm, kalkale, vakıf); med süresi ±1 hareke %95.9; doğru okunan kelimelerin ~%9’una yanlış uyarı |
| obadx/muaalem-model-v3_2 | MIT | 0.6B, tarayıcı için büyük | fonem + sıfat |
| IqraEval / QuranMB | belirsiz | veri kümesi | değerlendirme için |

Öneri: önce kendi sesini kaydedip dinleme (model yok); sonra isteğe bağlı indirilen HisnLabs tajweed-v2 (23 MB) ile onnxruntime-web denemesi. Sonuçlar “öneri” olarak gösterilmeli (yanlış uyarı oranı), hocayla doğrulanmalı. Apache-2.0, GPL-3.0 ile uyumlu; NOTICE ve atıf eklenir.

Kaynaklar: https://everyayah.com/data/recitations.js · https://github.com/cpfair/quran-align · https://huggingface.co/datasets/tarteel-ai/everyayah · https://qul.tarteel.ai/docs/with-segments · https://api-docs.quran.foundation/legal/developer-terms/ · https://quranicaudio.com/about · https://alquran.cloud/terms-and-conditions · https://huggingface.co/tarteel-ai/whisper-base-ar-quran · https://huggingface.co/iqbalaesthetic/Basira · https://huggingface.co/HisnLabs/tajweed-v2 · https://huggingface.co/obadx/muaalem-model-v3_2 · https://huggingface.co/IqraEval
