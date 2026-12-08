// Uygulama akışları: hoş geldin, ders kilidi, aralıklı tekrar, ders alıştırması, pratik, renkli okuma, yedek
import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp, lessonState } from "./helpers.mjs";

const tick = () => new Promise(r => setTimeout(r, 30));
const answerRight = a => { const k = a.ev("cur.Q.o.findIndex(o => o.ok)"); a.click(`[data-o="${k}"]`); };
const answerWrong = a => { const k = a.ev("cur.Q.o.findIndex(o => !o.ok)"); a.click(`[data-o="${k}"]`); };

test("ilk açılış: hoş geldin, ilk derse götürür, bütün sekmeler hatasız", async () => {
  const a = openApp();
  assert.match(a.text(), /Hoş geldin/);
  a.click("#first"); await tick();
  assert.equal(a.ev("view"), "dersler");
  assert.match(a.text(), /Tecvid nedir\?/);
  assert.ok(a.ev("S.ls.giris.r"));
  for (const t of ["calis", "dersler", "pratik", "gelisim", "ayarlar"]) { a.go(t); assert.ok(a.text().length > 50, t); }
  assert.deepEqual(a.errors, []);
  a.close();
});

test("dersler sırayla açılır; Ayarlar'dan kilit kapatılabilir", () => {
  const a = openApp({ state: lessonState(["giris"]), hash: "dersler" });
  assert.equal(a.ev("lessonUnlocked(LESSONS[1])"), false);
  a.click('[data-les="1"]');
  assert.equal(a.ev("dv.mode"), "hub"); // kilitli: açılmadı
  a.ev("S.set.seq = false"); a.ev("render()");
  assert.equal(a.ev("lessonUnlocked(LESSONS[5])"), true);
  a.click('[data-les="5"]');
  assert.equal(a.ev("dv.mode"), "lesson");
  assert.deepEqual(a.errors, []);
  a.close();
});

test("ders alıştırması: 6/8 ile geçilir, sıradaki ders açılır, XP ve bilgiler tekrara eklenir", () => {
  const a = openApp({ state: lessonState(["giris"]), hash: "dersler" });
  a.ev("startLessonQuiz(0)");
  for (let i = 0; i < 8; i++) { a.click(`[data-o="${a.ev("qz.cur.Q.o.findIndex(o => o.ok)")}"]`); a.click("#next"); }
  assert.match(a.text(), /8\/8/);
  assert.equal(a.ev("lessonPassed(LESSONS[0])"), true);
  assert.equal(a.ev("lessonUnlocked(LESSONS[1])"), true);
  assert.ok(a.ev("S.xp") >= 50 + 8 * 10 - 30);
  assert.ok(a.ev("Object.keys(S.p).length") >= 4);
  assert.ok(a.ev("S.bd.d1 && S.bd.tam1"));
  assert.deepEqual(a.errors, []);
  a.close();
});

test("ders alıştırmasında 5 doğru geçmez", () => {
  const a = openApp({ state: lessonState(["giris"]), hash: "dersler" });
  a.ev("startLessonQuiz(0)");
  for (let i = 0; i < 8; i++) { const k = a.ev(`qz.cur.Q.o.findIndex(o => ${i < 5 ? "o.ok" : "!o.ok"})`); a.click(`[data-o="${k}"]`); a.click("#next"); }
  assert.match(a.text(), /en az 6 doğru/);
  assert.equal(a.ev("lessonPassed(LESSONS[0])"), false);
  a.close();
});

test("Çalış: yeni bilgi tanıtılır; yanlış bilinen birkaç soru sonra yeniden gelir, doğru bilinen o gün sorulmaz", () => {
  const a = openApp({ state: Object.assign(lessonState(["nun1", "nun2"]), { set: { auto: false } }), hash: "calis" });
  assert.equal(a.ev("cur.type"), "intro");
  const first = a.ev("cur.id");
  assert.match(a.text(), /Yeni bilgi/);
  a.click("#start");
  assert.deepEqual(JSON.parse(a.ev(`JSON.stringify(S.p["${first}"].slice(0, 1))`)), [1]);
  // birkaç yeni bilgi tanıt, sonra ilki sorulunca yanlış cevapla
  let wrongId = null, seenAgain = false;
  for (let n = 0; n < 40; n++) {
    const t = a.ev("cur.type");
    if (t === "done") break;
    if (t === "intro") { a.click("#start"); continue; }
    const id = a.ev("cur.id");
    if (!wrongId) { wrongId = id; answerWrong(a); assert.match(a.text(), /Yanlış/); a.click("#next"); continue; }
    if (id === wrongId) { seenAgain = true; answerRight(a); a.click("#next"); continue; }
    answerRight(a); a.click("#next");
  }
  assert.ok(seenAgain, "yanlış bilinen öğe yeniden soruldu");
  // kutu 3 ve üstüne çıkan öğeler bugün yeniden sorulmaz
  const okToday = JSON.parse(a.ev("JSON.stringify(S.day.ok)"));
  for (const id of okToday) assert.ok(a.ev(`S.p["${id}"][0]`) >= 3);
  assert.deepEqual(a.errors, []);
  a.close();
});

test("Bilmiyorum: yanlış sayılır, yıldız düşer, yeniden sorulur", () => {
  const nm = Math.floor(Date.now() / 60000);
  const st = Object.assign(lessonState(["kalkale"]), { p: { "kalkale:0": [6, nm - 5, 3, 0, nm - 3000] }, set: { daily: 0, auto: false } });
  const a = openApp({ state: st, hash: "calis" });
  assert.equal(a.ev("cur.id"), "kalkale:0");
  a.click("#dunno");
  assert.match(a.text(), /Bilmiyorum dedin/);
  assert.equal(a.ev(`S.p["kalkale:0"][0]`), 5); // 3★ → 2★
  assert.equal(a.ev(`S.p["kalkale:0"][3]`), 1);
  assert.ok(a.ev(`retry.some(r => r.id === "kalkale:0")`));
  a.close();
});

test("örnek sorusu: ayet işaretli yeriyle gösterilir, seçenekler aynı aileden", () => {
  const a = openApp({ state: lessonState(["nun3"]), hash: "calis" });
  const ex = a.ev(`ITEMS.find(i => i.type === "ex" && i.r === "iklab").id`);
  a.ev(`cur = q(${JSON.stringify(ex)}); study()`);
  assert.ok(a.$(".card .ayah .hl"));
  const o = JSON.parse(a.ev("JSON.stringify(cur.Q.o.map(x => x.h))"));
  assert.ok(o.includes("İklâb")); assert.equal(o.length, 4);
  for (const x of o) assert.ok(["İzhâr", "İdğâm-ı me‘al-ğunne", "İdğâm-ı bilâ-ğunne", "İklâb", "İhfâ"].includes(x));
  a.close();
});

test("günlük plan ve Ne çalışayım?", () => {
  const a = openApp({ state: lessonState(["giris"]), hash: "calis" });
  assert.match(a.text(), /Bugünün planı/);
  assert.match(a.ev("suggest().why"), /yeni bilgi|tekrar/);
  const b = openApp({ state: lessonState(["giris"], true), hash: "calis" });
  b.ev("S.p = {}; S.ls = { giris: { r: 1, b: 8 } }; S.day = { d: dayStr(), n: 99, ok: [] };");
  assert.match(b.ev("suggest().why"), /Sıradaki dersin: “Mahreç bölgeleri/);
  a.close(); b.close();
});

test("pratik: kuralı bul açılan derslerin örneklerinden gelir ve istatistik tutar", async () => {
  const a = openApp({ state: lessonState(["nun1", "nun2", "nun3", "nun4"]), hash: "pratik" });
  a.ev(`PRAC[0].start()`);
  assert.equal(a.ev("pv.mode"), "quiz");
  const rules = JSON.parse(a.ev("JSON.stringify(qz.ids.map(id => ITEM[id].r))"));
  assert.equal(rules.length, 10);
  for (const r of rules) assert.ok(["izhar", "idgam_g", "idgam_bg", "iklab", "ihfa"].includes(r));
  for (let i = 0; i < 10; i++) { a.click(`[data-o="${a.ev("qz.cur.Q.o.findIndex(o => o.ok)")}"]`); a.click("#next"); }
  assert.equal(a.ev("S.md.kural.r"), 10);
  assert.match(a.text(), /10\/10/);
  assert.deepEqual(a.errors, []);
  a.close();
});

test("renkli okuma: renkler, grup düğmeleri, kelimeye dokununca kurallar", () => {
  const a = openApp({ hash: "pratik" });
  a.click("#oku"); a.click('[data-s="113"]');
  assert.match(a.text(), /Felak suresi/);
  const colored = a.$$(".mushaf [class^='tj-']").length;
  assert.ok(colored > 10);
  a.click('[data-tg="med"]');
  assert.ok(a.$$(".mushaf [class^='tj-']").length < colored);
  assert.equal(a.ev("S.set.tj.med"), false);
  const w = a.$$("[data-w]").find(x => x.textContent.normalize("NFD") === "شَرِّ".normalize("NFD"));
  a.click(w);
  assert.match(a.$("#wd").textContent, /Râ ince/);
  assert.ok(a.ev("S.rd[113]"));
  assert.deepEqual(a.errors, []);
  a.close();
});

test("yedek: dışa aktarılan durum geri yüklenince aynı ilerleme gelir", () => {
  const a = openApp({ state: lessonState(["giris"], true) });
  a.ev("S.xp = 777; save()");
  const txt = a.ev(`JSON.stringify({ app: "tilmiz-tecvid", v: 1, S })`);
  const b = openApp();
  assert.equal(b.ev(`restoreBackup(${JSON.stringify(txt)})`), true);
  assert.equal(b.ev("S.xp"), 777);
  assert.equal(b.ev("lessonPassed(LESSONS[0])"), true);
  assert.equal(JSON.parse(b.window.localStorage.getItem("tilmiz-tecvid-v1")).xp, 777);
  assert.equal(b.ev(`restoreBackup('{"app":"baska"}')`), false);
  assert.deepEqual(b.errors, []);
  a.close(); b.close();
});

test("bütün dersler ve bütün öğe soruları hatasız üretilir; her soruda tek doğru", () => {
  const a = openApp({ state: lessonState([], false) });
  assert.ok(a.ev("ITEMS.length") > 300);
  assert.equal(a.ev("EXAMPLES.length"), a.ev("DATA('ornekler').length"));
  const bad = a.ev(`ITEMS.filter(it => { for (let i = 0; i < 5; i++) { const q = makeQ(it); if (!q || q.o.filter(o => o.ok).length !== 1 || q.o.length < 2 || new Set(q.o.map(o => o.h)).size !== q.o.length) return true; } return false; }).map(i => i.id)`);
  assert.deepEqual([...bad], []);
  // derslerdeki Kur'an alıntıları çözülmüş (işaretli span)
  a.ev("S.set.seq = false");
  for (let k = 0; k < a.ev("LESSONS.length"); k++) { a.ev(`dv = { mode: "lesson", k: ${k}, step: 99 }; view = "dersler"; render()`); assert.doesNotMatch(a.text(), /\[\[/); }
  assert.deepEqual(a.errors, []);
  a.close();
});

test("rozetler ve gelişim ekranı", () => {
  const a = openApp({ state: Object.assign(lessonState(["giris", "mahrec1", "mahrec2", "mahrec3", "sifat1", "sifat2"], true), { xp: 600 }), hash: "gelisim" });
  a.ev("save()");
  assert.ok(a.ev("S.bd.grp_harf && S.bd.xp500 && S.bd.d6"));
  assert.match(a.text(), /Rozetler/);
  assert.match(a.text(), /6\/23/);
  a.close();
});
