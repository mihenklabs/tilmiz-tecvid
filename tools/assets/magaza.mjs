// Play mağaza görsellerini üretir: store/play-icon-512.png, store/feature-graphic-1024x500.png, store/screenshots/*.png (1080×1920).
// Derlenmiş siteyi (dist/site) yerel sunucuyla açar, Chrome/Edge'i başsız sürer (test/ui/ekran.mjs ile aynı yöntem).
// Kullanım: node tools/build.mjs && node tools/assets/magaza.mjs
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8099, DBG = 9339, OUT = path.join(root, "store");
const chromePath = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (e) {} if (Date.now() - t > ms) throw new Error("zaman aşımı"); await sleep(200); } }
class CDP {
  constructor(url) { this.ws = new WebSocket(url); this.id = 0; this.wait = new Map(); this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.wait.has(m.id)) { const [ok, no] = this.wait.get(m.id); this.wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } }; }
  open() { return new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = no; }); }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((ok, no) => this.wait.set(id, [ok, no])); }
  async ev(expr) { const r = await this.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
}

const les = {}; for (const id of ["e1", "e2", "e3", "e4", "h1", "h2", "h3", "h4", "nun1", "nun2", "nun3", "nun4", "mim"]) les[id] = { n: 1, ok: 1, at: "2026-12-10" };
// Ustalık: birkaç konu öğrenilmiş, birkaçı çalışılıyor (Gelişim tablosu ve günün planı için)
const m = {}; ["harf:ع", "harf:ح", "harf:غ", "harf:خ", "harf:ق", "harf:ك"].forEach((k, i) => { m["u:" + k] = i < 4 ? { b: 3, n: 99999, c: 3, w: 0 } : { b: 1, n: 99999, c: 1, w: 1 }; });
const STATE = { v: 2, t: Date.now(), welcomed: 1, elf: "ogren", sesNo: 1, les, m, set: {}, rd: { 1: "2026-12-10", 112: "2026-12-10", 113: "2026-12-11" }, log: { "2026-12-08": { a: 20, c: 17 }, "2026-12-09": { a: 14, c: 12 }, "2026-12-10": { a: 25, c: 22 } }, streak: { last: "2026-12-10", c: 3 } };
const go = (hash, extra = "") => `nav(${JSON.stringify(hash)}); await new Promise(r => setTimeout(r, 120)); ${extra}`;
const SHOTS = [
  ["1-dersler", go("dersler")],
  ["2-elifba", go("dersler", `goLesson(LIDX.e5);`)],
  ["3-pratik", go("antrenman", `startPractice(); let g = 0; while (gq && !/şaretli/.test(gq.cur.q.q) && g++ < 40) quizNext();`)],
  ["4-kurandan-oku", go("antrenman", `av = { mode: "read", s: 1 }; render(); await new Promise(r => setTimeout(r, 200)); const ws = [...document.querySelectorAll("[data-w^=\\"6:\\"]")]; ws[ws.length - 1].click(); await new Promise(r => setTimeout(r, 200)); document.querySelector(".wbub").scrollIntoView({ block: "end" });`)],
  ["5-mushaf", go("mushaf", `for (let i = 0; i < 60 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); mst().tj = true; mshGoto(582); await new Promise(r => setTimeout(r, 300)); document.querySelector('.mpage[data-p="582"]').scrollIntoView({ block: "start" }); window.__keep = 1;`)],
  ["6-gelisim", go("gelisim", `folds.add("p-harf"); render();`)],
];
const FEATURE = `<div style="position:fixed;inset:0;background:#17594A;color:#F5F7FA;display:flex;align-items:center;gap:56px;padding:0 64px;font-family:Rubik,sans-serif;overflow:hidden">
  <img src="icons/icon-512.png" style="width:230px;height:230px;border-radius:44px;flex:none;box-shadow:0 8px 30px #0006">
  <div><div style="font-size:64px;font-weight:700;line-height:1.1">Tilmiz Tecvid</div>
  <div style="font-size:30px;margin-top:14px;opacity:.92">Kur’an’ı tecvidle doğru okumayı öğren</div>
  <div style="font-size:24px;margin-top:26px;color:#E8B04A">Elifbâ · Tecvid · Mushaf · Hâfız sesi</div></div></div>`;

async function shot(c, file) { const r = await c.send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(file, Buffer.from(r.data, "base64")); console.log(path.relative(root, file)); }

async function main() {
  if (!chromePath) throw new Error("Chrome/Edge bulunamadı (CHROME=... ile yol ver)");
  fs.mkdirSync(path.join(OUT, "screenshots"), { recursive: true });
  fs.copyFileSync(path.join(root, "dist/site/icons/icon-512.png"), path.join(OUT, "play-icon-512.png")); console.log("store/play-icon-512.png");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tecvid-magaza-"));
  const srv = spawn(process.execPath, [path.join(root, "tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  const chrome = spawn(chromePath, ["--headless=new", `--remote-debugging-port=${DBG}`, `--user-data-dir=${tmp}`, "--no-first-run", "--disable-gpu", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  try {
    await until(() => fetch(`http://localhost:${PORT}/`).then(r => r.ok));
    const tabs = await until(() => fetch(`http://127.0.0.1:${DBG}/json/list`).then(r => r.json()).then(l => l.find(t => t.type === "page") && l));
    const c = new CDP(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await c.open();
    await c.send("Page.enable"); await c.send("Network.enable"); await c.send("Network.setBypassServiceWorker", { bypass: true });
    await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `try { localStorage.setItem("tilmiz-tecvid-v1", ${JSON.stringify(JSON.stringify(STATE))}); localStorage.setItem("tilmiz-tecvid-nudge", JSON.stringify({ off: 1, rev: 1 })); } catch (e) {}` });
    await c.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    const load = async () => { await c.send("Page.navigate", { url: `http://localhost:${PORT}/?r=${Math.random().toString(36).slice(2)}#dersler` }); await until(() => c.ev(`!!(typeof render === "function" && document.querySelector("#app h2, #app .top"))`)); await c.ev("document.fonts.ready.then(() => true)"); };
    await c.send("Emulation.setDeviceMetricsOverride", { width: 360, height: 640, deviceScaleFactor: 3, mobile: true });
    for (const [nm, code] of SHOTS) {
      await load(); await c.ev(`(async () => { ${code} })()`);
      await c.ev(`(async () => { document.querySelectorAll(".nudge, #toast").forEach(e => e.remove()); if (!document.querySelector(".wbub") && !window.__keep) window.scrollTo(0, 0); await document.fonts.ready; return true; })()`); await sleep(400);
      await shot(c, path.join(OUT, "screenshots", nm + ".png"));
    }
    await c.send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false });
    await load(); await c.ev(`(async () => { document.querySelectorAll("#toast, nav.tabs").forEach(e => e.remove()); document.body.insertAdjacentHTML("beforeend", ${JSON.stringify(FEATURE)}); await new Promise(r => setTimeout(r, 300)); await document.fonts.ready; return true; })()`); await sleep(400);
    await shot(c, path.join(OUT, "feature-graphic-1024x500.png"));
    c.ws.close();
  } finally { chrome.kill(); srv.kill(); await sleep(500); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {} }
}
main().then(() => process.exit(0), e => { console.error(e); process.exit(1); });
