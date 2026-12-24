// Eski adresten (mihenklabs.github.io/tilmiz-tecvid) ilerleme kurtarma: src/pwa/kurtar.html ile uygulamanın iki ucu birlikte denenir
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { root, openApp } from "./helpers.mjs";

const KEY = "tilmiz-tecvid-v1", NEW = "https://tilmiz-tecvid.github.io/", OLD = "https://mihenklabs.github.io/tilmiz-tecvid/kurtar.html";
const page = fs.readFileSync(path.join(root, "dist/site/kurtar.html"), "utf8");
const setup = w => { Object.defineProperty(w, "crypto", { value: globalThis.crypto }); w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; };
const oldPage = (raw, url = OLD, blobs = []) => new JSDOM(page, { url, runScripts: "dangerously", beforeParse(w) { setup(w); w.Blob = Blob; w.URL.createObjectURL = b => { blobs.push(b); return "blob:x"; }; if (raw) w.localStorage.setItem(KEY, raw); } });
const wait = async (f, ms = 3000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise(r => setTimeout(r, 10)); };

// Eski kayıt: biten ders, yarım soru, ustalık, notlu Mushaf işareti (gerçek bir oturumdan)
function oldRecord() {
  const a = openApp({ state: { v: 2, t: Date.now(), welcomed: 1, les: { h1: { n: 1, ok: 1, at: "2026-12-10" } }, log: { "2026-12-10": { a: 9, c: 8 } }, mp: { p: 5, z: 1, bm: [{ i: 0, w: 1, p: 1, note: "Türkçe not ع", at: "2026-12-10" }] } } });
  a.ev("goLesson(LIDX.h2)"); a.click("#lSkip"); a.ev("MS.answer('u:deneme', true); save()");
  const raw = a.window.localStorage.getItem(KEY); a.close(); return raw;
}
// Uygulama + dönüş. packet: (secret) => paket metni. Dönen: uygulama, uyarılar, sorulan onaylar
async function transfer({ state, packet, age = 0, yes = true, before }) {
  const alerts = [], asks = [];
  const a = openApp({ url: NEW, state, beforeParse(w) { setup(w); w.alert = m => alerts.push(m); w.confirm = m => { asks.push(m); return yes; }; } });
  const url = new URL(a.ev("recoveryURL()"));
  assert.equal(url.origin + url.pathname, OLD);
  if (age) a.ev(`(() => { const p = JSON.parse(localStorage.getItem(TRANSFER_KEY)); p.t -= ${age}; localStorage.setItem(TRANSFER_KEY, JSON.stringify(p)); })()`);
  const pk = await packet(url.hash.slice(5));
  if (before) before(a);
  const kept = a.window.localStorage.getItem(KEY);
  a.window.location.hash = "geri-" + pk;
  await wait(() => alerts.length || a.$("#toast").textContent.includes("geri getirildi") || (asks.length && !yes));
  return { a, alerts, asks, kept, now: () => a.window.localStorage.getItem(KEY), copies: () => Object.keys(a.window.localStorage).filter(k => k.startsWith(KEY + "-aktarim-oncesi-")) };
}
const pack = raw => async secret => { const d = oldPage(null); try { return await d.window.returnPacket(secret, raw); } finally { d.window.close(); } };

test("kurtarma kartı: yeni adreste boş kayıtta Dersler'de ve her zaman Ayarlar'da; başka adreste yok", () => {
  const full = { v: 2, welcomed: 1, les: { h1: { n: 1, ok: 1 } } };
  const a = openApp({ url: NEW }); assert.ok(a.$("#recGo")); a.go("ayarlar"); assert.ok(a.$("#recGo")); a.close();
  const b = openApp({ url: NEW, state: full }); assert.ok(!b.$("#recGo")); b.go("ayarlar"); assert.ok(b.$("#recGo")); b.close();
  const c = openApp(); assert.ok(!c.$("#recGo")); c.go("ayarlar"); assert.ok(!c.$("#recGo")); c.close();
});

test("boş + eski kayıt: ders, yarım soru, ustalık ve notlu Mushaf işareti sorulmadan gelir; anahtar ve adres temizlenir", async () => {
  const raw = oldRecord(), old = JSON.parse(raw), r = await transfer({ packet: pack(raw) });
  assert.deepEqual([r.alerts, r.asks], [[], []]);
  const s = JSON.parse(r.now());
  assert.equal(s.les.h1.ok, 1); assert.deepEqual(s.m, old.m); assert.deepEqual(s.mp.bm, old.mp.bm); assert.deepEqual(s.log, old.log);
  assert.equal(s.q.id, "L:h2"); assert.deepEqual(s.q.c.q, old.q.c.q);
  assert.equal(r.a.ev("gq.cur.q.q"), old.q.c.q.q, "yarım soru ekranda");
  assert.equal(r.a.window.localStorage.getItem(KEY + "-aktarim-anahtari"), null);
  assert.doesNotMatch(r.a.window.location.href, /geri-/);
  r.a.close();
});

test("dönüş yeni sekmede açılırsa da çalışır", async () => {
  const raw = oldRecord(), a = openApp({ url: NEW, beforeParse: setup }), url = new URL(a.ev("recoveryURL()")), pending = a.window.localStorage.getItem(KEY + "-aktarim-anahtari"); a.close();
  const pk = await pack(raw)(url.hash.slice(5));
  const b = openApp({ url: NEW, hash: "geri-" + pk, beforeParse(w) { setup(w); w.alert = () => {}; w.localStorage.setItem(KEY + "-aktarim-anahtari", pending); } });
  await wait(() => b.ev("!!S.les.h1")); assert.equal(b.ev("S.les.h1.ok"), 1); b.close();
});

test("iki dolu kayıt: sorulur; hayır → değişmez, evet → önce kopya saklanır", async () => {
  const raw = oldRecord(), state = { v: 2, welcomed: 1, les: { h3: { n: 1, ok: 1 } } };
  const no = await transfer({ state, packet: pack(raw), yes: false });
  assert.equal(no.asks.length, 1); assert.equal(no.now(), no.kept); assert.equal(no.copies().length, 0); no.a.close();
  const yes = await transfer({ state, packet: pack(raw) });
  assert.equal(yes.asks.length, 1); assert.ok(JSON.parse(yes.now()).les.h1); assert.ok(!JSON.parse(yes.now()).les.h3);
  assert.equal(yes.copies().length, 1); assert.ok(JSON.parse(yes.a.window.localStorage.getItem(yes.copies()[0])).les.h3); yes.a.close();
  // yalnızca Mushaf işareti olan kayıt da ilerlemedir
  const bm = await transfer({ state: { v: 2, mp: { p: 1, z: 1, bm: [{ i: 0, w: 0, p: 1, note: "x" }] } }, packet: pack(raw), yes: false });
  assert.equal(bm.asks.length, 1); bm.a.close();
});

test("kopya saklanamazsa mevcut kaydın üstüne yazılmaz", async () => {
  const r = await transfer({ state: { v: 2, welcomed: 1, les: { h3: { n: 1, ok: 1 } } }, packet: pack(oldRecord()),
    before: a => a.ev(`(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.includes("-aktarim-oncesi-")) throw new DOMException("dolu", "QuotaExceededError"); return o.call(this, k, v); }; })()`) });
  assert.equal(r.alerts.length, 1); assert.equal(r.now(), r.kept); assert.ok(r.a.ev("S.les.h3 && !S.les.h1")); r.a.close();
});

test("bozuk paket, yanlış anahtar, süresi geçmiş anahtar, eski kayıt yok, bozuk ve boş eski kayıt: uyarı, kayıt değişmez", async () => {
  const raw = oldRecord(), state = { v: 2, welcomed: 1, les: { h3: { n: 1, ok: 1 } } }, wrong = Buffer.alloc(32, 7).toString("base64");
  for (const [ad, o, re] of [
    ["bozuk", { packet: async () => "AAAA" }, /doğrulanamadı/],
    ["yanlış anahtar", { packet: () => pack(raw)(wrong) }, /doğrulanamadı/],
    ["süresi geçmiş", { packet: pack(raw), age: 6 * 60000 }, /süresi doldu/],
    ["eski kayıt yok", { packet: pack(null) }, /bulunamadı/],
    ["bozuk eski kayıt", { packet: pack("{bad") }, /okunamadı/],
    ["boş eski kayıt", { packet: pack(JSON.stringify({ v: 2, les: {} })) }, /ilerleme bulunamadı/],
  ]) {
    const r = await transfer({ state, ...o });
    assert.equal(r.alerts.length, 1, ad); assert.match(r.alerts[0], re, ad); assert.equal(r.now(), r.kept, ad); assert.equal(r.asks.length, 0, ad); assert.equal(r.copies().length, 0, ad);
    r.a.close();
  }
  // istenmemiş dönüş (anahtar yok)
  const alerts = [], a = openApp({ url: NEW, state, hash: "geri-AAAA", beforeParse(w) { setup(w); w.alert = m => alerts.push(m); } });
  await wait(() => alerts.length); assert.match(alerts[0], /süresi doldu/); assert.ok(a.ev("S.les.h3")); a.close();
});

test("kurtar.html: kayıtları listeler ve yedek biçiminde indirtir; eski kaydı değiştirmez", async () => {
  const raw = oldRecord();
  for (const url of [OLD, NEW + "kurtar.html"]) {
    const blobs = [], d = oldPage(raw, url, blobs), w = d.window;
    assert.equal(blobs.length, 1); assert.equal(w.localStorage.getItem(KEY), raw);
    const a = openApp(); assert.equal(a.ev(`importText(${JSON.stringify(await blobs[0].text())})`), null); assert.equal(a.ev("S.les.h1.ok"), 1); a.close(); w.close();
  }
  const none = oldPage(null); assert.match(none.window.document.body.textContent, /kayıt bulunamadı/); none.window.close();
});
