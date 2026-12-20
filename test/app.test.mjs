// Uygulama akışları: hoş geldin, ders kilidi, ustalık motoru, okuma soruları, antrenman, Gelişim, sözlük, yedek, taşıma
import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "./helpers.mjs";

const tick = () => new Promise(r => setTimeout(r, 30));
const a0 = () => "h1";
const st = (extra = {}) => Object.assign({ v: 2, t: Date.now(), welcomed: 1 }, extra);
// Şimdiki soruyu doğru (ya da yanlış) cevapla: dokunma sorusunda harfe, seçenekte düğmeye basar
function answer(a, right = true) {
  const q = a.ev("gq.cur.q");
  if (q.kind === "tap") { const all = a.$$("[data-tap]").map(x => x.dataset.tap), t = [...q.targets]; const pick = right ? t[0] : all.find(x => !t.includes(x)); if (pick === undefined) return false; a.click(`[data-tap="${pick}"]`); }
  else if (q.kind === "word") { const all = a.$$("[data-tw]").map(x => x.dataset.tw), t = [...q.targets].map(String); const pick = right ? t[0] : all.find(x => !t.includes(x)); if (pick === undefined) return false; a.click(`[data-tw="${pick}"]`); }
  else a.click(`[data-qo="${[...q.opts].findIndex(o => o.ok === right)}"]`);
  return true;
}

test("ilk açılış: bildiklerini işaretle (hiçbiri → Elifbâ, harfler → harekeler, Kur’an → tecvid); sekmeler hatasız", async () => {
  const a = openApp();
  assert.match(a.text(), /Hoş geldin/);
  assert.match(a.text(), /Harflerin okunuşunu biliyorum/);
  a.click("#wGo"); await tick();
  assert.equal(a.ev("LES[lv.k].id"), "e1");
  const b = openApp(); b.click("#wKuran"); b.ev("document.querySelector('#wKuran').dispatchEvent(new Event('change'))"); b.click("#wGo"); await tick();
  assert.equal(b.ev("LES[lv.k].id"), "h1"); assert.equal(b.ev("LES[nextLesson()].id"), "h1"); b.close();
  const c = openApp(); c.ev("document.querySelector('#wHarf').checked = true"); c.click("#wGo"); await tick();
  assert.equal(c.ev("LES[lv.k].id"), "e5"); assert.equal(c.ev("LES.filter(earnedL).length"), 0, "atlanan dersler başarı sayılmaz"); c.close();
  for (const t of ["dersler", "antrenman", "gelisim", "ayarlar", "sozluk"]) { a.go(t); assert.ok(a.text().length > 40, t); }
  assert.equal(a.$$("nav.tabs a").length, 4);
  assert.deepEqual(a.errors, []);
  a.close();
});

test("kilitli derse dokununca onayla açılır; onaylanmazsa açılmaz", () => {
  let ok = false;
  const a = openApp({ state: st(), beforeParse: w => { w.confirm = () => ok; } });
  assert.equal(a.ev("lesUnlocked(3)"), false);
  a.click('[data-les="3"]');
  assert.equal(a.ev("lv.mode"), "list");
  ok = true; a.click('[data-les="3"]');
  assert.equal(a.ev("lv.mode"), "les");
  assert.equal(a.ev("S.unl[LES[3].id]"), 1);
  a.close();
});

test("ustalık motoru: her birim art arda 2 doğru ister; yanlış birim sıfırlanır ve yeniden gelir; ders bitince sıradaki açılır", () => {
  const a = openApp({ state: st() });
  a.ev("goLesson(LIDX.nun3); lv.step = 99; render()");
  a.ev("S.unl.nun3 = 1");
  a.click("#lQuiz");
  const n = a.ev("gq.units.length");
  assert.ok(n >= 3);
  // ilk soruyu yanlış cevapla: birim sıfırlanır, yeniden gelir
  const u0 = a.ev("gq.cur.u.key");
  assert.ok(answer(a, false));
  assert.match(a.text(), /Doğrusu|Doğru harf|Doğru kelime/);
  assert.doesNotMatch(a.text(), /Yanlış\.|Doğru!/); // doğru/yanlış yazısı yok
  assert.equal(a.ev("gq.cur.u.st"), 0);
  assert.equal(a.ev("gq.cur.u.miss"), 1);
  a.click("#qNext");
  let guard = 0, sawAgain = false;
  while (a.ev("!!gq") && guard++ < 100) { if (a.ev("gq.cur.u.key") === u0) sawAgain = true; answer(a, true); a.ev("quizNext()"); }
  assert.ok(sawAgain, "yanlış birim yeniden soruldu");
  assert.ok(guard >= 2 * n, "her birim en az iki kez soruldu");
  assert.equal(a.ev("passed(LES[LIDX.nun3])"), true);
  assert.match(a.text(), /Dersi bitirdin/);
  assert.deepEqual(a.errors, []);
  a.close();
});

test("önceki kart: cevaplanan soru salt okunur gösterilir, soruya dönülür", () => {
  const a = openApp({ state: st({ set: { seq: false } }) });
  a.ev("goLesson(LIDX.med1); lv.step = 99; render()"); a.click("#lQuiz");
  answer(a, true); a.ev("quizNext()");
  a.click("#qPrev");
  assert.match(a.text(), /Önceki soru/);
  assert.equal(a.$$("[data-qo]:not([disabled])").length, 0);
  a.click("#qFwd");
  assert.doesNotMatch(a.text(), /Önceki soru/);
  a.close();
});

test("derslerde kural adı sorulmaz; her birim geçerli bir soru üretir (tek doğru ya da boş olmayan dokunma hedefi)", () => {
  const a = openApp({ state: st() });
  const bad = a.ev(`(() => { const names = new Set(KR.map(r => r.ad)), out = []; for (const L of LES) for (const u of lessonUnits(L)) for (let i = 0; i < 6; i++) { const q = u.gen();
    if (q.kind === "tap" || q.kind === "word") { if (!q.targets.length) out.push(L.id + " boş hedef " + u.key); for (const n of names) if (q.q.includes(n)) out.push(L.id + " soru: " + q.q); continue; }
    if (q.opts.filter(o => o.ok).length !== 1) out.push(L.id + " doğru sayısı " + u.key);
    if (new Set(q.opts.map(o => o.h)).size !== q.opts.length) out.push(L.id + " tekrar eden seçenek " + u.key);
    for (const o of q.opts) if (names.has(o.h)) out.push(L.id + " kural adı: " + o.h);
    if (/hangi (tecvid )?kural|hangi med|hangi idğâm/i.test(q.q)) out.push(L.id + " soru: " + q.q); } return out; })()`);
  assert.deepEqual([...bad], []);
  a.close();
});

test("her soruda hâfız sesi için bir ayet var (dersler ve antrenman); ayetler ses paketinde (paket yerelde varsa)", async () => {
  const fs = await import("node:fs");
  const les = {}; for (const id of ["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "h1", "h2", "h3", "h4", "nun1", "nun2", "nun3", "nun4", "mim", "gunne", "med1", "med2", "med3", "med4", "kalkale", "lam", "ra", "celal", "vakif", "isaret", "ibtida"]) les[id] = { n: 1, ok: 1, at: "2026-12-10" };
  const a = openApp({ state: st({ les }) });
  const r = a.ev(`(() => { const miss = [], refs = new Set(), chk = (src, q) => { if (!q.ref) { if (!/^(harfad|hece):/.test(q.sesKey || "")) miss.push(src); } else refs.add(q.ref); }; // Elifbâ harf adı ve hece soruları kullanıcının kaydını çalar
    for (const L of LES) for (const u of lessonUnits(L)) for (let i = 0; i < 8; i++) chk(L.id + " " + u.key, u.gen());
    for (const m of TR_MODES) if (m.gen && m.ok()) { const g = m.gen(); for (let i = 0; i < 120; i++) chk(m.id, g()); }
    return { miss: [...new Set(miss)], refs: [...refs] }; })()`);
  assert.deepEqual([...r.miss], []);
  const idx = "D:/Tilmiz/tilmiz-tecvid-ses/index.json";
  if (fs.existsSync(idx)) { const files = JSON.parse(fs.readFileSync(idx, "utf8")).files; assert.deepEqual([...r.refs].filter(x => !files["ayet:" + x]), []); }
  a.close();
});

test("dokunma sorusu: doğru harf doğru, başka harf yanlış sayılır", () => {
  const a = openApp({ state: st({ set: { seq: false } }) });
  const ex = a.ev(`EXAMPLES.find(e => e.r === "kalkale_k" && e.ref === "113:1")`);
  a.ev(`startQuiz({ title: "t", gen: () => exQ(EXAMPLES.find(e => e.r === "kalkale_k" && e.ref === "113:1")), back: () => {} })`);
  assert.ok(ex);
  assert.equal(a.ev("gq.cur.q.kind"), "tap");
  const t = a.ev("gq.cur.q.targets[0]"), all = a.$$("[data-tap]").map(x => x.dataset.tap), wrong = all.find(x => x !== t);
  a.click(`[data-tap="${wrong}"]`);
  assert.match(a.text(), /Doğru harf yeşil/);
  assert.equal(a.ev("gq.wrong"), 1);
  assert.ok(a.$(".tk.ans"));
  a.click("#qNext");
  a.ev(`gq.cur = { q: exQ(EXAMPLES.find(e => e.r === "kalkale_k" && e.ref === "113:1")), a: null }; render()`);
  a.click(`[data-tap="${t}"]`);
  assert.equal(a.ev("gq.right"), 1);
  assert.doesNotMatch(a.text(), /Doğru!|Yanlış\./);
  a.close();
});

test("Pratik: tek Pratik, yalnızca bitirilen derslerden; doğru bilinen tekrar sorulmaz, bitince Bugünlük yeter; kuralı bul ve durak işaretleri çalışır", () => {
  const a = openApp({ state: st({ les: { h1: { n: 1, ok: 1 }, nun1: { n: 0 }, isaret: { n: 0 } } }), hash: "antrenman" });
  assert.equal(a.ev(`TR_MODES.filter(m => m.id.startsWith("sec_")).length`), 0, "bölüm pratikleri birleşti");
  assert.ok(a.ev("practiceUnits().every(u => lessonKeys(LES[LIDX.h1]).includes('u:' + u.key))"), "yalnızca bitirilen ders (h1)");
  a.click(`[data-tm="${a.ev(`TR_MODES.findIndex(m => m.id === "pratik")`)}"]`);
  const n = a.ev("practiceUnits().length"), seen = new Set();
  for (let i = 0; i < n + 3 && a.ev("!!gq"); i++) { const k = a.ev("gq.cur.q.mk"); assert.ok(!seen.has(k), "doğru bilinen yeniden soruldu: " + k); seen.add(k); answer(a, true); a.ev("quizNext()"); }
  assert.match(a.text(), /Bugünlük yeter/);
  assert.ok(a.ev("Object.keys(S.m).length") >= n);
  for (const id of ["kural", "vakif"]) {
    a.ev("av = { mode: 'hub' }; render()");
    a.click(`[data-tm="${a.ev(`TR_MODES.findIndex(m => m.id === "${id}")`)}"]`);
    for (let i = 0; i < 4; i++) { answer(a, true); a.ev("quizNext()"); }
    a.click("#qEnd");
    assert.equal(a.ev(`S.pr["${id}"].r`), 4, id);
  }
  assert.deepEqual(a.errors, []);
  a.close();
});

test("günün planı: tekrarlar birikince Pratik, yoksa sıradaki ders", () => {
  const a = openApp({ state: st({ les: { h1: { n: 1, ok: 1 } } }) });
  assert.ok(a.$("[data-les]") && /Ders/.test(a.$(".nextc").textContent), "ders önerilir");
  a.ev("for (const k of lessonKeys(LES[LIDX.h1])) S.m[k] = { b: 1, n: Mastery.today() - 1, c: 1, w: 0 }; render()");
  assert.ok(a.$("#goPrac"), "tekrar önerilir");
  a.click("#goPrac"); assert.ok(a.ev("!!gq && gq.id === 'pratik'"));
  a.close();
});

test("Kur’an’dan oku: renkler, grup düğmeleri, kelimeye dokununca altında baloncuk; başka yere dokununca kapanır", () => {
  const a = openApp({ state: st(), hash: "antrenman" });
  a.click(`[data-tm="${a.ev(`TR_MODES.findIndex(m => m.id === "renkli")`)}"]`);
  a.click('[data-s="113"]');
  const colored = a.$$(".mushaf [class^='tj-']").length;
  assert.ok(colored > 10);
  a.click('[data-tg="med"]');
  assert.ok(a.$$(".mushaf [class^='tj-']").length < colored);
  const w = a.$$("[data-w]").find(x => x.textContent.normalize("NFD") === "شَرِّ".normalize("NFD"));
  a.click(w);
  assert.match(a.$(".wbub").textContent, /Râ ince/);
  a.document.body.click();
  assert.ok(!a.$(".wbub"));
  a.close();
});

test("Gelişim: seri, dersler, rozetler ve mozaik; tema rozetle açılır", () => {
  const les = Object.fromEntries(["h1", "h2", "h3", "h4"].map(id => [id, { n: 1, ok: 1, at: "2026-12-10" }]));
  const a = openApp({ state: st({ les }), hash: "gelisim" });
  assert.match(a.text(), /4\/30/);
  for (const f of ["cal", "p-harf", "rw"]) assert.ok(a.$(`details.fold[data-f="${f}"]`), f);
  assert.ok(!a.$('details[data-f="ders"]') && !a.$('details[data-f="tab"]'), "ayrı Dersler ve tablo yok");
  assert.match(a.$('details[data-f="p-harf"]').textContent, /4\/4 ders tamamlandı/);
  assert.ok(a.ev("S.bd.ilk && S.bd.sec_harf"));
  assert.ok(a.$("svg.mosaic"));
  a.click('[data-bd="ilk"]');
  assert.ok(a.$(".bmodal"));
  a.close();
});

test("sözlük: Türkçe ve Arapça arama, örnekler Tanzil metninden", () => {
  const a = openApp({ state: st(), hash: "sozluk" });
  a.ev("dq = 'ihfa'; dictView()");
  assert.match(a.text(), /İhfâ/);
  a.ev("dq = 'إخفاء'; dictView()");
  assert.match(a.text(), /İhfâ/);
  assert.doesNotMatch(a.text(), /\[\[/);
  a.close();
});

test("yedek: dışa aktarılan durum geri yüklenir; başka dosya reddedilir", () => {
  const a = openApp({ state: st({ les: { h1: { n: 1, ok: 1 } } }) });
  const txt = a.ev("exportText()");
  const b = openApp();
  assert.equal(b.ev(`importText(${JSON.stringify(txt)})`), null);
  assert.equal(b.ev("passed(LES[LIDX.h1])"), true);
  assert.match(b.ev(`importText('{"app":"baska"}')`), /değil/);
  a.close(); b.close();
});

test("1. sürüm kaydı taşınır: 8'de 6 ile geçilen dersler tamam, yıldızlı tekrar ve XP silinir", () => {
  const old = { v: 1, xp: 500, p: { "nun1:0": [5, 0, 1, 0] }, ls: { nun1: { r: 1, b: 7 }, nun2: { r: 1, b: 3 }, giris: { r: 1, b: 8 } }, md: { kural: { r: 9, w: 1 } }, streak: { last: "2026-12-09", c: 2 } };
  const a = openApp({ state: old });
  assert.equal(a.ev("S.v"), 2);
  assert.equal(a.ev("passed(LES[LIDX.nun1])"), true);
  assert.equal(a.ev("passed(LES[LIDX.nun2])"), false);
  assert.equal(a.ev("S.xp"), undefined);
  assert.equal(a.ev("S.p"), undefined);
  assert.equal(a.ev("S.pr.kural.r"), 9);
  assert.deepEqual(a.errors, []);
  a.close();
});

test("hatırlatmalar: ders yokken plan boş; ders başlayınca 14 günlük plan, sessiz saat dışında", () => {
  const a = openApp({ state: st() });
  assert.equal(a.ev("buildPlan().length"), 0);
  a.ev("S.les.h1 = { n: 0 }; S.streak = { last: dayStr(new Date(Date.now() - 864e5)), c: 3 }");
  const plan = a.ev("buildPlan()");
  assert.ok(plan.length >= 5);
  for (const p of plan) { const m = new Date(p.at).getHours() * 60 + new Date(p.at).getMinutes(); assert.ok(m >= 8 * 60 && m < 21 * 60, "sessiz saat: " + p.title); }
  a.go("ayarlar");
  assert.match(a.text(), /Hatırlatmalar/);
  a.close();
});

test("ayette bul: ayetin tamamı gösterilir, doğru kelimeler o ayetteki bütün eşleşmeler; kural adı yalnızca Kuralı bul'da", () => {
  const a = openApp({ state: st({ set: { seq: false } }) });
  assert.ok(a.ev("lessonUnits(LES[LIDX.nun4]).some(u => u.key.startsWith('bul:nasal'))"));
  a.ev("startQuiz({ title: 't', gen: () => bulQ('nasal', ['ihfa']), back: () => {} }); view = 'dersler'; render()");
  const q = a.ev("gq.cur.q");
  assert.equal(q.kind, "word");
  assert.doesNotMatch(q.q, /İhfâ/);
  assert.equal(a.$$("[data-tw]").length, a.ev(`anOf("${q.ref}").words.length`));
  const exp = a.ev(`bulWords(anOf("${q.ref}"), BUL.nasal.has, BUL.nasal.pick).sort()`);
  assert.deepEqual([...q.targets].sort(), [...exp]);
  const wrong = a.$$("[data-tw]").map(x => x.dataset.tw).find(x => !q.targets.map(String).includes(x));
  a.click(`[data-tw="${wrong}"]`);
  assert.match(a.text(), /Doğru kelime/);
  assert.ok(a.$(".twd.ans"));
  const k = a.ev("bulKuralQ('ihfa')");
  assert.match(k.q, /İhfâ hangi kelimede/);
  a.close();
});

test("Mushaf: uç uca sayfalar, kaldığı sayfa; ☰ → Git · İşaretler · Tecvid renkleri; kısa dokunuş boş, basılı tutunca kural + işaret + not; renk ayarı", async () => {
  const a = openApp({ state: st({ mp: { p: 440 } }), hash: "mushaf" });
  for (let i = 0; i < 40 && !a.$(".mpage"); i++) await tick();
  assert.ok(a.$$(".mpage").length >= 3, "sayfalar uç uca");
  assert.ok(!a.$(".mtop") && !a.$("#mNext") && !a.$("#mPrev"), "üst çubuk ve ok düğmesi yok");
  a.click("#mFab"); assert.deepEqual(a.$$(".mpop [data-mp]").map(b => b.textContent.replace(/^\S+ /, "")), ["Git", "İşaretler", "Tecvid renkleri"]);
  a.click('[data-mp="git"]');
  assert.match(a.$(".msheet").textContent, /Yâsîn · Cüz 22/);
  assert.ok(!a.$(".msheet [data-mt]"), "panelde sekme çubuğu yok");
  const sure = a.$(".msheet #ml button"); assert.equal(sure.textContent, "1. Fâtiha", "sure listesi sade");
  a.click('[data-mg="cuz"]'); a.click('[data-juz="30"]');
  const hz = a.$$(".msheet [data-sp]"); assert.equal(hz.length, 4, "cüzde 4 hizb");
  a.click(hz[0]); assert.equal(a.ev("S.mp.p"), 582); // 30. cüz Nebe’ ile başlar
  const w = a.$("[data-mw]"); a.click(w); assert.ok(!a.$(".wbub"), "kısa dokunuş bir şey açmaz");
  w.dispatchEvent(new a.window.MouseEvent("pointerdown", { bubbles: true, clientX: 5, clientY: 5 })); await new Promise(r => setTimeout(r, 600));
  assert.ok(a.$(".wbub.mwb"), "basılı tutunca kelime balonu");
  a.click("#bmN"); a.$("#bmNote").value = "deneme notu"; a.click("#bmSave");
  assert.equal(a.ev("S.mp.bm[0].note"), "deneme notu");
  assert.ok(a.$("[data-bm]"), "işaretli kelime vurgulu");
  a.click("#mFab"); a.click('[data-mp="isaret"]'); assert.match(a.$(".msheet").textContent, /deneme notu/);
  a.ev("document.querySelector('.msheet').remove()");
  a.ev("S.mp.tj = true"); a.click("#mFab"); a.click('[data-mp="renk"]');
  a.click('[data-tc="mlz"][data-col="off"]'); assert.equal(a.ev("S.mp.tjc.mlz"), "off");
  assert.match(a.$("#mScroll").getAttribute("style"), /--c-mlz:currentColor/);
  assert.equal(a.ev("MSH.text.length"), 6236);
  assert.deepEqual(a.errors.filter(e => !/Not implemented/.test(e)), []); // jsdom scrollBy desteklemiyor
  a.close();
});

test("K1: kaydedilemezse kalıcı uyarı, yeniden deneyince kalkar; okunamayan kayıt silinmez", () => {
  const a = openApp({ state: st() });
  a.ev(`(() => { window.__orig = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException("dolu", "QuotaExceededError"); }; save(); })()`);
  assert.ok(a.$("#saveErr"), "uyarı çıktı");
  a.ev("Storage.prototype.setItem = window.__orig");
  a.click("#saveRetry");
  assert.equal(a.$("#saveErr"), null, "uyarı kalktı");
  a.close();
  const b = openApp({ beforeParse: w => w.localStorage.setItem("tilmiz-tecvid-v1", "{bozuk") });
  assert.ok(b.ev("Object.keys(localStorage)").some(k => k.startsWith("tilmiz-tecvid-v1-okunamadi-")), "bozuk kayıt ayrı saklandı");
  b.close();
});

test("sıfırlama basılı tutarak çalışır; kısa dokunuş silmez", async () => {
  const a = openApp({ state: st({ les: { [a0()]: { n: 1, ok: 1 } } }) });
  a.go("ayarlar"); a.click("#reset");
  assert.equal(Object.keys(a.ev("S").les).length, 1, "tek dokunuş silmedi");
  a.$("#reset").dispatchEvent(new a.window.Event("pointerdown")); await new Promise(r => setTimeout(r, 2300));
  assert.equal(Object.keys(a.ev("S").les).length, 0, "basılı tutunca sıfırlandı");
  a.close();
});

test("Android yedeği: sıkıştırılmış yedek boş kayda kendiliğinden döner, dolu kayda dokunulmaz", async () => {
  const full = { v: 2, welcomed: 1, les: { [a0()]: { n: 1, ok: 1 } }, log: { "2026-12-01": { a: 5, c: 4 } } };
  const a = openApp();
  const data = await a.ev(`gzPack(JSON.stringify({ app: "tilmiz-tecvid", v: 2, S: ${JSON.stringify(full)} }))`);
  a.ev(`natBackupMsg({ type: "backup", t: 1, data: ${JSON.stringify(data)} })`);
  await new Promise(r => setTimeout(r, 200));
  assert.equal(a.ev("S").les[a0()].ok, 1, "boş kayda geri yüklendi");
  a.close();
  const b = openApp({ state: st({ les: { x: { ok: 1 } } }) });
  b.ev(`natBackupMsg({ type: "backup", t: 1, data: ${JSON.stringify(data)} })`);
  await new Promise(r => setTimeout(r, 200));
  assert.equal(b.ev("S").les[a0()], undefined, "dolu kayda dokunulmadı");
  b.close();
});

test("işaretli soru: işaret gerçekten çizilir; şıklarda eş anlam ve kapsama yok (CLASH)", () => {
  const les = {}; for (const id of ["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "h1", "h2", "h3", "h4", "nun1", "nun2", "nun3", "nun4", "mim", "gunne", "med1", "med2", "med3", "med4", "kalkale", "lam", "ra", "celal", "vakif", "isaret", "ibtida"]) les[id] = { n: 1, ok: 1 };
  const a = openApp({ state: st({ les }) });
  const bad = a.ev(`(() => { const out = [], chk = (src, q) => {
      if (/şaretli/.test(q.q) && !/class="(hl|mk)"/.test(q.show || "")) out.push(src + " işaretsiz: " + q.q);
      if (q.opts) { const c = q.opts.find(o => o.ok).h; for (const o of q.opts) if (!o.ok && clash(c, o.h)) out.push(src + " çakışan şık: " + c + " / " + o.h); } };
    for (const L of LES) for (const u of lessonUnits(L)) for (let i = 0; i < 10; i++) chk(L.id + " " + u.key, u.gen());
    for (const m of TR_MODES) if (m.gen && m.ok()) { const g = m.gen(); for (let i = 0; i < 300; i++) chk(m.id, g()); }
    return [...new Set(out)].slice(0, 20); })()`);
  assert.deepEqual([...bad], []);
  assert.ok(a.ev("getComputedStyle(document.body) && [...document.styleSheets].some(s => [...s.cssRules].some(r => r.selectorText === '.hl'))"), ".hl biçimi var");
  a.close();
});

test("T4: yarım kalan ders yenilenince aynı soruya döner", () => {
  const a = openApp({ state: st({ les: { e1: { n: 1, ok: 1 } } }) });
  a.ev("lv = { mode: 'les', k: LIDX.h1, step: 0 }; render()"); a.click("#lSkip");
  answer(a, true); a.ev("quizNext()"); answer(a, false);
  const q1 = a.ev("gq.cur.q.q + '|' + (gq.cur.q.ref || '') + '|' + (gq.cur.q.show || '')"), s = a.ev("S");
  assert.equal(s.q.id, "L:h1"); assert.equal(s.q.r, 1); assert.equal(s.q.w, 1);
  a.close();
  const b = openApp({ state: s });
  assert.ok(b.ev("!!gq"), "açılışta alıştırma açıldı");
  assert.equal(b.ev("gq.cur.q.q + '|' + (gq.cur.q.ref || '') + '|' + (gq.cur.q.show || '')"), q1, "aynı soru, ayet ve işaret");
  assert.notEqual(b.ev("gq.cur.a"), null, "cevaplanmış hâli korunur");
  assert.equal(b.ev("gq.right + gq.wrong"), 2);
  b.close();
});

// G1 (GPT bağımsız denetimi) kabul testi: üretim filtresinden (CLASH) bağımsız, elle yazılmış beklenen cevaplar.
// KABUL[doğru] = o soruda doğru sayılabilecek diğer cevaplar; bunlar yanlış şık olarak hiç gelmemeli.
const KABUL = {
  "Geçmek daha iyidir; durmak da caizdir.": ["Durmak da geçmek de caizdir."], // eski genel izin metni artık hiç gelmemeli
  "Durmak daha iyidir; geçmek de caizdir.": ["Durmak da geçmek de caizdir."],
  "Durmak gerekir.": ["Dur."], "Dur.": ["Durmak gerekir.", "Durmak iyi olur."], "Durmak iyi olur.": ["Dur."],
  "Durmak caiz ama geçmek daha iyidir.": ["Nefes yetmezse durulabilir; geçmek daha iyidir."], "Nefes yetmezse durulabilir; geçmek daha iyidir.": ["Durmak caiz ama geçmek daha iyidir."],
  "2, 4 veya 6 hareke": ["6 hareke (üç elif)", "2 hareke (bir elif)"], "Durunca 2, 4 ya da 6 hareke": ["6 hareke (üç elif)", "2 hareke (bir elif)"], // eski biçim (T-01) yeniden doğmasın
  "Sakin ه (h)": ["Son harf sakin (harekesiz) okunur", "ة yerine h okunur"],
  "Medd-i ârız": ["Medd-i lîn", "Medd-i tabîî"], "Medd-i lîn": ["Medd-i ârız"],
};
test("G1 kabul testi: hiçbir soruda doğru sayılabilecek bir cevap yanlış şık olmaz; ârız/lîn, sılî/kılî, nûn kelime sınırı, yuvarlak tâ", () => {
  const les = {}; for (const id of ["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "h1", "h2", "h3", "h4", "nun1", "nun2", "nun3", "nun4", "mim", "gunne", "med1", "med2", "med3", "med4", "kalkale", "lam", "ra", "celal", "vakif", "isaret", "ibtida"]) les[id] = { n: 1, ok: 1 };
  const a = openApp({ state: st({ les }) });
  const qs = a.ev(`(() => { const out = []; const add = q => { if (q.opts) out.push({ q: q.q, ok: q.opts.find(o => o.ok).h, wrong: q.opts.filter(o => !o.ok).map(o => o.h) }); };
    for (const L of LES) for (const u of lessonUnits(L)) for (let i = 0; i < 12; i++) add(u.gen());
    for (const m of TR_MODES) if (m.gen && m.ok()) { const g = m.gen(); for (let i = 0; i < 400; i++) add(g()); }
    for (const set of ["medine", "turkiye"]) for (const x of VKF[set]) for (let i = 0; i < 20; i++) add(vakifQ(set, x));
    for (let i = 0; i < 300; i++) add(stopQ());
    return out; })()`);
  const bad = new Set();
  for (const q of qs) for (const w of q.wrong) if ((KABUL[q.ok] || []).includes(w)) bad.add(q.q + " → doğru: " + q.ok + " / yanlış gösterilen: " + w);
  assert.deepEqual([...bad], []);
  assert.ok(qs.some(q => q.ok === "2, 4 veya 6 hareke" && /hangi sürelerin tümü/.test(q.q)), "ârız/lîn sorusu yeni biçimde");
  assert.ok(qs.some(q => q.ok === "Sakin ه (h)"), "yuvarlak tâ sesle sorulur");
  assert.ok(qs.filter(q => /bu harfle başlarsa/.test(q.q)).length && !qs.some(q => /^Nûn-i sâkin ya da tenvinden sonra bu harf/.test(q.q)), "nûn sorusunda kelime sınırı");
  assert.ok(!qs.some(q => [q.ok, ...q.wrong].includes("Durmak da geçmek de caizdir.")), "genel izin şıkkı tercih belirtmediğini söyler");
  // T-03 karşı örnek: aynı kelimedeki نْي (A‘lâ 16, ٱلدُّنْيَا) idğâm değildir
  assert.equal(a.ev(`anOf("87:16").rules.some(r => r.r === "idgam_g" && r.p.some(p => anOf("87:16").words[p[0]].t.normalize("NFD").includes("ٱلدُّنْيَا".normalize("NFD"))))`), false);
  a.close();
});

test("Android yedeği: boş kayıt yedeğin üstüne yazılmaz (yalnızca sıfırlamada)", () => {
  const a = openApp();
  const sent = a.ev(`(() => { const out = []; natPort = { postMessage: m => out.push(JSON.parse(m)) }; natCaps.backup = 1; natBackup(true); return out.length; })()`);
  assert.equal(sent, 0, "boş kayıt gönderilmedi");
  a.close();
});
