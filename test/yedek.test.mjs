// Android yedeği ve sıfırlama: PlanBridge'in deposu (SharedPreferences) burada `store` ile taklit edilir
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { openApp as open } from "./helpers.mjs";

// Başarısız testte açık kalan pencere süreci bekletmesin
const opened = []; const openApp = o => { const a = open(o); opened.push(a); return a; };
afterEach(() => { for (const a of opened.splice(0)) try { a.close(); } catch (e) {} });

const KEY = "tilmiz-tecvid-v1", full = { v: 2, welcomed: 1, les: { h1: { n: 1, ok: 1 } }, log: { "2026-12-01": { a: 5, c: 4 } } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Yerel uygulamanın kanalı: açılınca önce yetenekler, sonra (varsa) saklı yedek gelir; sayfanın gönderdiği yedek depoya yazılır
function connect(a, store) {
  const port = { postMessage: m => { const d = JSON.parse(m); if (d.type === "tilmiz-backup") store.data = d.data; } };
  const e = new a.window.MessageEvent("message", { origin: "android-app://io.github.mihenklabs.tilmiztecvid" });
  Object.defineProperty(e, "ports", { value: [port] }); a.window.dispatchEvent(e);
  const old = store.data;
  port.onmessage({ data: JSON.stringify({ type: "caps", review: 1, backup: 1 }) });
  if (old) port.onmessage({ data: JSON.stringify({ type: "backup", t: 1, data: old }) });
}
const pack = async S => { const a = openApp(); const d = await a.ev(`gzPack(${JSON.stringify(JSON.stringify({ app: "tilmiz-tecvid", v: 2, S }))})`); a.close(); return d; };
const read = async d => { const a = openApp(); const t = await a.ev(`gzUnpack(${JSON.stringify(d)})`); a.close(); return JSON.parse(t).S; };
async function reset(a) { a.go("ayarlar"); a.$("#reset").dispatchEvent(new a.window.Event("pointerdown")); for (let i = 0; i < 300 && Object.keys(a.ev("S.les")).length; i++) await sleep(10); assert.equal(a.ev("Object.keys(S.les).length"), 0); }

test("sıfırlamada kanal kapalıysa: sonraki açılışta eski ilerleme geri gelmez, depoya boş kayıt yazılır", async () => {
  const store = { data: await pack(full) };
  const a = openApp({ state: full }); await reset(a); const saved = JSON.parse(a.window.localStorage.getItem(KEY)); a.close();
  const b = openApp({ state: saved }); connect(b, store); await sleep(150);
  assert.equal(b.ev("Object.keys(S.les).length"), 0, "eski ilerleme geri gelmedi");
  assert.deepEqual((await read(store.data)).les, {}, "Android yedeği boşaldı"); b.close();
});

test("sıfırlamadan önce sıkıştırılmaya başlanan eski kayıt, boş kaydı ezmez", async () => {
  const store = {}, a = openApp({ state: full }); connect(a, store); await sleep(100);
  // İlk (eski) sıkıştırma, sıfırlamanınkinden sonra bitsin
  a.ev(`window.__free = []; window.__orig = gzPack; gzPack = s => new Promise(r => __free.push(() => __orig(s).then(r)))`);
  a.ev("natBackup(true)"); await reset(a);
  const n = a.ev("__free.length"); for (let i = n - 1; i >= 0; i--) { a.ev(`__free[${i}]()`); await sleep(60); }
  assert.deepEqual((await read(store.data)).les, {}, "depoda son kalan boş kayıt"); a.close();
});

test("yedek açılırken sıfırlanırsa eski ilerleme geri gelmez; sıfırlama sonrası yeni ilerleme yine yedeklenir ve geri yüklenir", async () => {
  const store = { data: await pack(full) }, a = openApp();
  a.ev(`window.__u = gzUnpack; gzUnpack = async s => { await new Promise(r => window.__go = r); return __u(s); }`);
  connect(a, store); await reset(a).catch(() => {}); await sleep(2100); a.ev("__go()"); await sleep(100);
  assert.equal(a.ev("Object.keys(S.les).length"), 0);
  a.ev("S.les.h2 = { n: 1, ok: 1 }; save(); natBackup(true)"); await sleep(100);
  assert.ok((await read(store.data)).les.h2); a.close();
  const b = openApp(); connect(b, store); await sleep(150); assert.ok(b.ev("!!S.les.h2"), "site verisi silinince geri yüklendi"); b.close();
});
