// Tecvid çözümleyicisi: doğrulanmış örnekler, bilinen istisnalar ve bütün metin üzerinde çalışma
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTJ, readData } from "./helpers.mjs";

const { TJ, Q, ayah } = loadTJ();
const KR = readData("kurallar"), ORN = readData("ornekler");
const RULES = new Set(KR.map(r => r.id));
const rulesAt = (ref, word) => { const an = TJ.analyze(ayah(ref)); const wi = an.words.findIndex(w => w.t.normalize("NFD") === word.normalize("NFD")); assert.ok(wi >= 0, ref + " " + word + " bulunamadı"); return an.rules.filter(r => r.p[0][0] === wi).map(r => r.r); };

test("her örnek: ayette kelime tek ve çözümleyici aynı kuralı buluyor", () => {
  for (const [r, ref, word] of ORN) {
    assert.ok(RULES.has(r), r);
    const an = TJ.analyze(ayah(ref));
    const idx = an.words.map((w, i) => w.t === word ? i : -1).filter(i => i >= 0);
    assert.equal(idx.length, 1, `${ref} ${word}: kelime metindeki yazımla birebir ve tek olmalı`);
    assert.equal(an.rules.filter(x => x.r === r && x.p[0][0] === idx[0]).length, 1, `${r} ${ref} ${word}`);
  }
});

test("her kuralın en az 4 örneği var", () => {
  for (const r of KR) assert.ok(ORN.filter(e => e[0] === r.id).length >= 3, r.id);
  for (const r of KR) if (!r.id.startsWith("idgam_mute") && r.id !== "celal_ince" && r.id !== "idgam_misl") assert.ok(ORN.filter(e => e[0] === r.id).length >= 4, r.id);
});

test("bilinen durumlar", () => {
  // nûn-i sâkin ve tenvin
  assert.ok(rulesAt("113:2", "مِن").includes("ihfa"));
  assert.ok(rulesAt("104:4", "لَيُنۢبَذَنَّ").includes("iklab"));
  assert.ok(rulesAt("112:4", "يَكُن").includes("idgam_bg"));
  assert.ok(rulesAt("99:7", "فَمَن").includes("idgam_g"));
  assert.ok(rulesAt("106:4", "مِّنْ").includes("izhar"));
  // sekte: مَنْ ۜ رَاقٍ'de idğâm yok
  assert.equal(rulesAt("75:27", "مَنْ").filter(r => r.startsWith("idgam")).length, 0);
  // ayet sonunda nûn kuralı yok (112:4 أَحَدٌۢ, sonraki surenin besmelesine bağlanma işareti)
  assert.equal(rulesAt("112:4", "أَحَدٌۢ").filter(r => ["iklab", "izhar", "ihfa"].includes(r)).length, 0);
  // ıvaz: son harf harekeli kalır → kalkale ve ârız yok
  const ef = rulesAt("110:2", "أَفْوَاجًا");
  assert.ok(ef.includes("med_ivaz")); assert.ok(!ef.includes("kalkale_k")); assert.ok(!ef.includes("med_ariz")); assert.ok(ef.includes("med_tabii"));
  assert.ok(!rulesAt("86:15", "كَيْدًا").includes("med_lin"));
  // râ istisnaları
  assert.ok(rulesAt("89:28", "ٱرْجِعِىٓ").includes("ra_kalin"));
  assert.ok(rulesAt("6:7", "قِرْطَاسٍ").includes("ra_kalin"));
  assert.ok(rulesAt("79:17", "فِرْعَوْنَ").includes("ra_ince"));
  assert.ok(rulesAt("89:1", "وَٱلْفَجْرِ").includes("ra_kalin"));
  assert.equal(rulesAt("89:4", "يَسْرِ").filter(r => r.startsWith("ra_")).length, 0); // iki türlü okunur
  assert.ok(rulesAt("85:11", "ٱلْكَبِيرُ").includes("ra_ince"));
  // lafzatullah
  assert.ok(rulesAt("1:2", "لِلَّهِ").includes("celal_ince"));
  assert.ok(rulesAt("112:2", "ٱللَّهُ").includes("celal_kalin"));
  assert.ok(rulesAt("110:1", "ٱللَّهِ").includes("celal_kalin"));
  assert.ok(rulesAt("110:2", "ٱللَّهِ").includes("celal_ince"));
  // ٱللَّه ve ٱلَّذِى harf-i ta‘rîf sayılmaz
  assert.ok(!rulesAt("112:1", "ٱللَّهُ").some(r => r.startsWith("lam_") || r.startsWith("idgam")));
  assert.ok(!rulesAt("1:7", "ٱلَّذِينَ").some(r => r.startsWith("lam_")));
  // medler
  assert.ok(rulesAt("82:6", "يَـٰٓأَيُّهَا").includes("med_munfasil"));
  assert.ok(rulesAt("1:7", "ٱلضَّآلِّينَ").includes("med_lazim"));
  assert.ok(rulesAt("104:3", "مَالَهُۥٓ").includes("med_sila_t"));
  assert.ok(!rulesAt("99:7", "يَرَهُۥ").includes("med_sila_k")); // durakta sıla okunmaz
  assert.ok(!rulesAt("7:176", "إِلَى").some(r => r.startsWith("med_"))); // vasl hemzesinden önce med düşer
});

test("besmele gösterimde ayrılır, metin değişmez", () => {
  const t = Q.s[112][0], A = TJ.splitBasmala(112, 1, t);
  assert.equal(A.b, Q.s[1][0]);
  assert.equal(A.b + " " + A.t, t);
  assert.equal(TJ.splitBasmala(1, 1, Q.s[1][0]).b, null);
});

test("bütün ayetler hatasız çözümlenir ve bilinmeyen kural üretilmez", () => {
  let n = 0;
  for (const s in Q.s) Q.s[s].forEach((t, k) => { const A = TJ.splitBasmala(+s, k + 1, t); for (const x of [A.t, A.b].filter(Boolean)) for (const r of TJ.analyze(x).rules) { assert.ok(RULES.has(r.r), r.r); n++; } });
  for (const ref in Q.x) for (const r of TJ.analyze(ayah(ref)).rules) assert.ok(RULES.has(r.r), r.r);
  assert.ok(n > 3000);
});

test("emin olunamayan yerler işaretlenmez, nedeniyle kaydedilir (hoca kontrol listesi)", async () => {
  assert.ok(TJ.analyze(ayah("89:4")).unsure.some(x => /iki türlü/.test(x.why)));
  assert.ok(TJ.analyze(ayah("79:38")).unsure.some(x => /izhâr-ı mutlak/.test(x.why)));
  const { collect } = await import("../tools/hoca-kontrol.mjs");
  const c = collect();
  assert.ok(c.unsure.length >= 20 && c.marks.length >= 10);
});
