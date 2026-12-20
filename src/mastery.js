// ================= USTALIK MOTORU (Tilmiz ailesi ortak modülü) =================
// Bağımsız, DOM kullanmaz; Osmanlıca ve Tecvid aynı dosyayı kullanır (kopyalanır, uygulamaya özgü kod içermez).
// Fikir: her soru maddesi (harf, kelime, cümle, kural sorusu…) bir anahtarla izlenir ve Leitner kutularında ilerler.
//  - Kutu yalnızca maddenin TEKRAR ZAMANI GELMİŞSE doğru cevapla bir artar: aynı gün ikinci doğru ustalığı şişirmez.
//  - Aralıklar gün olarak GAPS; kutu KNOWN'a (3) varınca madde "öğrenildi" sayılır: en az üç ayrı günde doğru cevap gerekir.
//  - Yanlış cevap kutuyu iki geri alır, madde hemen yeniden tekrar zamanına girer.
//  - Bu oturumda doğru bilinen madde oturum boyunca yeniden sorulmaz (weight 0); havuz biterse çağıran taraf karar verir.
// Kayıt biçimi (uygulamanın kendi kayıt nesnesinde, ör. S.m): { [anahtar]: { b: kutu, n: tekrar günü, c: doğru, w: yanlış, l: son gün } }
// Kullanım:
//   const MS = Mastery.create(() => S.m);          // depo her çağrıda yeniden okunur (geri yükleme ve sıfırlamadan sonra da doğru)
//   MS.answer("w:كتاب", true); save();              // cevap kaydı (kaydetmek çağıranın işi)
//   const k = MS.pick(keys);                        // tekrar zamanı gelenler > yeniler > az bilinenler; oturumda doğru bilinenler hariç
//   MS.summary(keys) → { known, learning, due, fresh, total, pct }
const Mastery = (() => {
  const GAPS = [0, 1, 3, 7, 16, 35], MAX = GAPS.length - 1, KNOWN = 3;
  const today = (t = Date.now()) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5); // yerel gün numarası
  function create(store) {
    const st = () => store() || {}, sess = new Set();
    function answer(k, ok, t) {
      const d = today(t), s = st(), it = s[k] || (s[k] = { b: 0, n: d, c: 0, w: 0 });
      if (ok) { it.c++; if (it.n <= d) { it.b = Math.min(MAX, it.b + 1); it.n = d + GAPS[it.b]; } sess.add(k); }
      else { it.w++; it.b = Math.max(0, it.b - 2); it.n = d; sess.delete(k); }
      it.l = d; return it;
    }
    const item = k => st()[k];
    const box = k => (item(k) || {}).b || 0;
    const known = k => box(k) >= KNOWN;
    const seen = k => !!item(k);
    const due = k => { const it = item(k); return !!it && it.n <= today(); };
    const level = k => box(k) / MAX;
    // Seçme ağırlığı: 0 = şimdi sorma
    function weight(k) {
      if (sess.has(k)) return 0;
      const it = item(k); if (!it) return 2;                    // yeni
      if (it.n <= today()) return 4 + (it.w > it.c ? 2 : 0);    // tekrar zamanı gelmiş (zorlanılan daha sık)
      return 0.2 + (MAX - it.b) * 0.15;                         // zamanı gelmemiş: seyrek, az bilinen biraz daha sık
    }
    function pick(keys, extra = () => 1) {
      const ws = keys.map(k => weight(k) * extra(k)), sum = ws.reduce((a, b) => a + b, 0);
      if (!sum) return null;
      let r = Math.random() * sum; for (let i = 0; i < keys.length; i++) { r -= ws[i]; if (r <= 0) return keys[i]; }
      return keys[keys.length - 1];
    }
    function summary(keys) {
      let kn = 0, le = 0, du = 0, lv = 0;
      for (const k of keys) { if (known(k)) kn++; else if (seen(k)) le++; if (due(k)) du++; lv += level(k); }
      return { known: kn, learning: le, due: du, fresh: keys.length - kn - le, total: keys.length, pct: keys.length ? Math.round(100 * lv / keys.length) : 0 };
    }
    return { answer, weight, pick, box, known, seen, due, level, summary, inSession: k => sess.has(k), resetSession: () => sess.clear() };
  }
  return { create, today, GAPS, KNOWN };
})();
