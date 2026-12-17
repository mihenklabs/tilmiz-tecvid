// Uygulama simgelerini üretir: tools/assets/simge.html'i (canvas + Amiri) başsız Chrome/Edge'de çizer ve PNG olarak yazar.
// Çıktı: src/pwa/icons/{icon-192,icon-512,maskable-512,monochrome-192}.png, store/play-icon-512.png. Kullanım: node tools/assets/simge.mjs
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../..");
const PORT = 8093, DBG = 9343;
const OUT = { "icon-192": "src/pwa/icons/icon-192.png", "icon-512": "src/pwa/icons/icon-512.png", "maskable-512": "src/pwa/icons/maskable-512.png", "monochrome-192": "src/pwa/icons/monochrome-192.png", "play-icon-512": "store/play-icon-512.png", "ic-bg": "android/src/main/res/drawable-nodpi/tecvid_ic_bg.png", "ic-fg": "android/src/main/res/drawable-nodpi/tecvid_ic_fg.png", "ic-mono": "android/src/main/res/drawable-nodpi/tecvid_ic_mono.png" };
const chromePath = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"].filter(Boolean).find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (e) {} if (Date.now() - t > ms) throw new Error("zaman aşımı"); await sleep(200); } }
const srv = http.createServer((req, res) => { const f = path.join(here, req.url === "/" ? "simge.html" : decodeURIComponent(req.url.split("?")[0])); if (!f.startsWith(here) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "font/woff2" }); fs.createReadStream(f).pipe(res); }).listen(PORT);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tecvid-simge-"));
const chrome = spawn(chromePath, ["--headless=new", `--remote-debugging-port=${DBG}`, `--user-data-dir=${tmp}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
try {
  const tabs = await until(() => fetch(`http://127.0.0.1:${DBG}/json/list`).then(r => r.json()).then(l => l.find(t => t.type === "page") && l));
  const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m.result); wait.delete(m.id); } };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send("Page.enable"); await send("Page.navigate", { url: `http://localhost:${PORT}/` }); await sleep(1500);
  const r = await send("Runtime.evaluate", { expression: "make()", awaitPromise: true, returnByValue: true });
  fs.mkdirSync(path.join(root, "android/src/main/res/drawable-nodpi"), { recursive: true });
  for (const [k, url] of Object.entries(r.result.value)) { fs.writeFileSync(path.join(root, OUT[k]), Buffer.from(url.split(",")[1], "base64")); console.log(OUT[k]); }
  ws.close();
} finally { chrome.kill(); srv.close(); await sleep(400); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {} }
process.exit(0);
