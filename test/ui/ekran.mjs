// Gerçek tarayıcıda ekran testi: bütün ekranlar 320/360/412 px genişlikte, %100 ve %200 yazı boyutunda,
// açık ve karanlık temada açılır; şunlar aranır:
//  1. yatay taşma (sayfa yana kayıyor ya da bir öğe ekrandan çıkıyor)
//     ya da bir öğe içinde durduğu kutudan (kenarlıklı kart, bölüm) yana taşıyor
//  2. form alanı yazısı 16 px'ten küçük (iPhone yazarken yakınlaştırır)
//  3. dokunma alanı küçük: ana düğmeler 44 px'ten, diğer etkileşimli öğeler 24 px'ten alçak
//  4. yazı/arka plan renk karşıtlığı WCAG AA'nın altında (4,5:1; büyük yazıda 3:1)
// Bağımlılık yok: Chrome/Edge'i başsız açar, DevTools protokolüyle (yerleşik WebSocket) sürer.
// Kullanım: npm run test:ui   (önce derler; CHROME ortam değişkeniyle tarayıcı yolu verilebilir)
// Tilmiz'in (ElifBe/test/ui/ekran.mjs) ekran testinden Tecvid ekranlarına uyarlandı.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8098, DBG = 9338;
const FULL = process.argv.includes("--full");
const WIDTHS = FULL ? [320, 360, 375, 412] : [320, 412];
const SCALES = [1, 2];
const THEMES = ["light", "dark"];

function findChrome() {
  const c = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean);
  const f = c.find(p => fs.existsSync(p));
  if (!f) throw new Error("Chrome/Edge bulunamadı (CHROME=... ile yol ver)");
  return f;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) { const t = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch (e) {} if (Date.now() - t > ms) throw new Error("zaman aşımı"); await sleep(200); } }

// ---- DevTools protokolü ----
class CDP {
  constructor(url) { this.ws = new WebSocket(url); this.id = 0; this.wait = new Map(); this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && this.wait.has(m.id)) { const [ok, no] = this.wait.get(m.id); this.wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } }; }
  open() { return new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = no; }); }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((ok, no) => this.wait.set(id, [ok, no])); }
  async ev(expr) { const r = await this.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
}

// Birkaç dersi bitirmiş, birkaç sure okumuş bir kullanıcı: ekranlar dolu görünsün
const les = {}; for (const id of ["h1", "h2", "h3", "h4", "nun1", "nun2"]) les[id] = { n: 1, ok: 1, at: "2026-12-10" };
const STATE = { v: 2, t: Date.now(), welcomed: 1, les, set: { seq: false }, rd: { 112: "2026-12-10" }, oku: { "112:1": "2026-12-10" }, pr: { karisik: { r: 40, w: 9 } }, err: { ihfa: 4, "ح": 2 } };

// Ekranlar: [ad, sayfada çalışacak kod]
const go = (hash, extra = "") => `location.hash = "#${hash}"; await new Promise(r => setTimeout(r, 50)); ${extra}`;
const SCREENS = [
  ["Dersler", go("dersler")],
  ["Ders anlatımı", go("dersler", `goLesson(LIDX.nun4)`)],
  ["Ders özeti", go("dersler", `goLesson(LIDX.nun4); lv.step = 99; render();`)],
  ["Ders sorusu (seçenek)", go("dersler", `goLesson(LIDX.med2); lv.step = 99; render(); startQuiz({ title: "Uzatmalar", units: lessonUnits(LES[LIDX.med2]), back: () => {} }); gq.cur = { q: exQ(EXAMPLES.find(e => e.r === "med_muttasil")), a: null }; render();`)],
  ["Ders sorusu (harfe dokun)", go("dersler", `startQuiz({ title: "Kalkale", gen: () => exQ(EXAMPLES.find(e => e.r === "kalkale_k")), back: () => {} }); gq.cur = { q: { kind: "tap", ref: "113:1", ws: [2], targets: ["2:4"], q: "Sesi yaylanan (kalkale yapılan) harfe dokun.", info: "", ctx: "Ayet sonunda durarak" }, a: null }; render();`)],
  ["Ayette bul", go("dersler", `startQuiz({ title: "İhfâ", gen: () => bulQ("nasal", ["ihfa"]), back: () => {} });`)],
  ["Okunuş sorusu, yanlış", go("dersler", `startQuiz({ title: "İklâb", gen: () => okunusQ(OKN[8]), back: () => {} }); const k = gq.cur.q.opts.findIndex(o => !o.ok); document.querySelector('[data-qo="' + k + '"]').click();`)],
  ["Pratik", go("antrenman")],
  ["Kur’an’dan oku: sureler", go("antrenman", `av = { mode: "suras" }; render();`)],
  ["Kur’an’dan oku", go("antrenman", `av = { mode: "read", s: 98 }; render(); document.querySelector("[data-w]").click();`)],
  ["Mushaf", go("mushaf", `for (let i = 0; i < 50 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); S.mp.p = 440; render();`)],
  ["Mushaf: menü", go("mushaf", `for (let i = 0; i < 50 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); document.querySelector("#mFab").click();`)],
  ["Mushaf: Git", go("mushaf", `for (let i = 0; i < 50 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); mshPanel("git");`)],
  ["Mushaf: cüz", go("mushaf", `for (let i = 0; i < 50 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); mshGo = "cuz"; mshPanel("git");`)],
  ["Mushaf: tecvid renkleri", go("mushaf", `for (let i = 0; i < 50 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); mst().tj = true; mshPanel("renk");`)],
  ["Mushaf: kelime", go("mushaf", `for (let i = 0; i < 50 && !document.querySelector(".mpage"); i++) await new Promise(r => setTimeout(r, 100)); mshWordBubble(document.querySelector(".mpage [data-mw]"));`)],
  ["Gelişim", go("gelisim")],
  ["Gelişim: bölümler açık", go("gelisim", `document.querySelectorAll("details.fold").forEach(d => d.open = true);`)],
  ["Dersler: bölümler açık", go("dersler", `document.querySelectorAll("details.fold").forEach(d => d.open = true);`)],
  ["Sözlük", go("sozluk")],
  ["Ayarlar", go("ayarlar")],
];

// Sayfada çalışan denetim: sorunları [tür, açıklama] olarak döndürür
const CHECK = String.raw`(() => {
  const out = [], W = window.__W || innerWidth, seen = new Set();
  const add = (k, s) => { const key = k + s; if (!seen.has(key)) { seen.add(key); out.push([k, s]); } };
  const vis = el => { const st = getComputedStyle(el); if (st.visibility === "hidden" || st.display === "none" || +st.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = el => { const c = (el.className && typeof el.className === "string") ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""; const id = el.id ? "#" + el.id : ""; const t = (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 30); return el.tagName.toLowerCase() + id + c + (t ? " «" + t + "»" : ""); };
  const clipped = el => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true; } return false; };
  // Öğenin kutusu: en yakın yan kenarlıklı ata (mutlak ya da sabit konumlu öğeler bilerek dışarıda durabilir)
  const boxOf = el => { for (let a = el; a && a.id !== "app"; a = a.parentElement) { const st = getComputedStyle(a); if (st.position === "absolute" || st.position === "fixed") return null; if (a !== el && st.borderLeftStyle !== "none" && parseFloat(st.borderLeftWidth) > 0 && parseFloat(st.borderRightWidth) > 0 && !st.display.startsWith("inline")) return a; } return null; };
  if (document.documentElement.scrollWidth > W + 1) add("taşma", "sayfa yana kayıyor: " + document.documentElement.scrollWidth + " > " + W);
  const app = document.getElementById("app");
  for (const el of document.querySelectorAll("#app *, nav.tabs *")) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !clipped(el) && getComputedStyle(el).position !== "fixed") add("taşma", name(el) + " ekrandan çıkıyor (" + Math.round(r.left) + "–" + Math.round(r.right) + ")");
    // Kutudan taşma: ekranın içinde kalsa da kart kendi kutusunun dışına çıkmasın (20 Ara: Dersler'de açılan bölümdeki ders kartları)
    const box = boxOf(el); if (box && !clipped(el)) { const b = box.getBoundingClientRect(); if (r.right > b.right + 1.5 || r.left < b.left - 1.5) add("kutu", name(el) + " kutusundan taşıyor: " + name(box) + " (" + Math.round(r.left) + "–" + Math.round(r.right) + " / " + Math.round(b.left) + "–" + Math.round(b.right) + ")"); }
  }
  for (const el of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, select")) {
    if (vis(el) && parseFloat(getComputedStyle(el).fontSize) < 15.9) add("form", name(el) + " yazı " + getComputedStyle(el).fontSize);
  }
  for (const el of document.querySelectorAll("#app button, #app a[href], #app summary, #app [role=button], #app input, #app select, nav.tabs a")) {
    if (!vis(el) || el.disabled) continue;
    const r = el.getBoundingClientRect();
    const main = el.matches(".btn, nav.tabs a, .opts button, .hub, .linkbtn, .ib, details.fold > summary") // A5: sık kullanılan düğmeler ≥44 px;
    if (main && r.height < 43.5) add("dokunma", name(el) + " yüksekliği " + Math.round(r.height) + " px (≥44)");
    else if (!main && (r.height < 23.5 || r.width < 23.5) && !el.closest("p, li, .note, .sub, .ay")  /* satır içi ayet kelimeleri metin gibidir */ ) add("dokunma", name(el) + " " + Math.round(r.width) + "×" + Math.round(r.height) + " px (≥24)");
  }
  const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const unit = /^color\(/.test(c) ? 1 : 255; const [r, g, b] = m.slice(0, 3).map(v => { v = v / unit; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const alpha = c => { const a = c.match(/\/\s*([\d.]+)\s*\)$/) || c.match(/^rgba\([^)]*,\s*([\d.]+)\)$/); return a ? +a[1] : 1; };
  const bgOf = el => { for (let a = el; a; a = a.parentElement) { const st = getComputedStyle(a); if (st.backgroundImage !== "none" && !/gradient/.test(st.backgroundImage) ) return null; if (alpha(st.backgroundColor) > 0.9) return st.backgroundColor; if (/gradient/.test(st.backgroundImage)) return null; } return getComputedStyle(document.body).backgroundColor; };
  for (const el of document.querySelectorAll("#app *, nav.tabs *")) {
    if (!vis(el) || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const st = getComputedStyle(el); if (alpha(st.color) < 0.5) continue;
    const bg = bgOf(el); if (!bg) continue;
    const L1 = lum(st.color), L2 = lum(bg); if (L1 == null || L2 == null) continue;
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const fs = parseFloat(st.fontSize), big = fs >= 24 || (fs >= 18.66 && +st.fontWeight >= 700);
    const need = el.closest("button:disabled, [aria-disabled=true]") ? 0 : big ? 3 : 4.5;
    if (ratio < need - 0.05) add("renk", name(el) + " " + ratio.toFixed(2) + ":1 (" + st.color + " / " + bg + ")");
  }
  return out;
})()`;

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tecvid-ui-"));
  const srv = spawn(process.execPath, [path.join(root, "tools/serve.mjs"), String(PORT)], { stdio: "ignore" });
  const chrome = spawn(findChrome(), ["--headless=new", `--remote-debugging-port=${DBG}`, `--user-data-dir=${tmp}`, "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  const issues = new Map(); // tür+açıklama → yerler
  try {
    await until(() => fetch(`http://localhost:${PORT}/`).then(r => r.ok));
    const tabs = await until(() => fetch(`http://127.0.0.1:${DBG}/json/list`).then(r => r.json()).then(l => l.find(t => t.type === "page") && l));
    const c = new CDP(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await c.open();
    await c.send("Page.enable"); await c.send("Runtime.enable");
    await c.send("Page.addScriptToEvaluateOnNewDocument", { source: `try { if (!localStorage.getItem("tilmiz-tecvid-v1")) localStorage.setItem("tilmiz-tecvid-v1", ${JSON.stringify(JSON.stringify(STATE))}); } catch (e) {}` });
    // service worker sınamayı eski önbellekle bozmasın
    await c.send("Network.enable"); await c.send("Network.setBypassServiceWorker", { bypass: true });
    // Öz-sınama: denetim gerçekten yakalıyor mu (bilerek bozuk öğeler)
    await c.send("Emulation.setDeviceMetricsOverride", { width: 360, height: 760, deviceScaleFactor: 2, mobile: true });
    await c.send("Page.navigate", { url: `http://localhost:${PORT}/?r=${Math.random().toString(36).slice(2)}#dersler` });
    await until(() => c.ev(`!!(typeof render === "function" && document.querySelector("#app .top, #app h2"))`));
    await sleep(800); // ses paketi okununca ekran bir kez yeniden çizilir (SES.init); eklenen bozuk öğeler silinmesin
    await c.ev(`(() => { document.getElementById("app").insertAdjacentHTML("beforeend", '<div style="width:600px">geniş</div><input style="font-size:12px"><button class="btn" style="height:30px;min-height:0">küçük</button><p style="color:#c8c8c8;background:#fff">soluk</p><div style="border:1px solid;width:200px"><div style="width:215px">kutudan taşan</div></div>'); return true; })()`);
    await c.ev("window.__W = 360");
    const self = new Set((await c.ev(CHECK)).map(x => x[0]));
    for (const k of ["taşma", "kutu", "form", "dokunma", "renk"]) if (!self.has(k)) throw new Error("öz-sınama: '" + k + "' sorunu yakalanamadı");
    let n = 0;
    for (const theme of THEMES) for (const w of WIDTHS) for (const s of SCALES) {
      await c.send("Emulation.setDeviceMetricsOverride", { width: w, height: 760, deviceScaleFactor: 2, mobile: true });
      await c.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
      await c.send("Page.navigate", { url: `http://localhost:${PORT}/?r=${Math.random().toString(36).slice(2)}#dersler` });
      await until(() => c.ev(`!!(typeof render === "function" && document.querySelector("#app .top, #app h2"))`));
      // Android'in yazı boyutu ayarı gibi: kök ve gövde yazı boyutunu büyüt
      await c.ev(`(() => { document.documentElement.dataset.theme = ${JSON.stringify(theme)}; const el = document.createElement("style"); el.textContent = "html{font-size:${16 * s}px!important} body{font-size:${16 * s}px!important}"; document.head.appendChild(el); return true; })()`);
      for (const [nm, code] of SCREENS) {
        try { await c.ev(`(async () => { ${code} })()`); } catch (e) { const k = "hata\u0000" + nm + ": " + e.message.split("\n")[0]; issues.set(k, (issues.get(k) || new Set()).add(`${w}px`)); continue; }
        await sleep(120);
        const found = await c.ev(`window.__W = ${w}; ` + CHECK);
        n++;
        for (const [kind, msg] of found) { const k = kind + "\u0000" + nm + ": " + msg; issues.set(k, (issues.get(k) || new Set()).add(`${theme} ${w}px ×${s}`)); }
      }
    }
    c.ws.close();
    const by = {};
    for (const [k, where] of issues) { const [kind, msg] = k.split("\u0000"); (by[kind] = by[kind] || []).push(`  ${msg}  [${[...where].slice(0, 4).join(", ")}${where.size > 4 ? ", …" : ""}]`); }
    console.log(`${n} ekran denendi (${SCREENS.length} ekran × ${WIDTHS.length} genişlik × ${SCALES.length} yazı boyutu × ${THEMES.length} tema)`);
    for (const k of Object.keys(by)) console.log(`\n${k} (${by[k].length}):\n` + by[k].join("\n"));
    if (issues.size) { console.log(`\n✖ ${issues.size} sorun`); process.exitCode = 1; } else console.log("✔ sorun yok");
  } finally {
    chrome.kill(); srv.kill();
    await sleep(500); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  }
}
main().catch(e => { console.error(e); process.exit(1); });
