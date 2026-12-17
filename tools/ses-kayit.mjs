// Elifbâ seslerini kaydetme sayfası (yerel): harf adları ve harekeli heceler. Tarayıcıda kaydedilir, dinlenir, kaydedilir.
// Kullanım: node tools/ses-kayit.mjs [kayıt-klasörü=D:/Tilmiz/tilmiz-tecvid-ses-ham/kayit] [--port 8094]  → http://localhost:8094/
// Dosyalar <klasör>/<ad>.webm olarak yazılır (ad: docs/ses-kaydi/liste.md, öncelik 5). Pakete eklemek için:
//   node tools/ses-paketi.mjs <ayet-ve-kayıt-klasörü> ...  (ses-paketi .webm dosyalarını Opus'a çevirir, sessizliği kırpar)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { recordingList } from "./ses-liste.mjs";

const args = process.argv.slice(2), pi = args.indexOf("--port"), port = pi >= 0 ? +args[pi + 1] : 8094;
const dir = path.resolve(args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--port") || "D:/Tilmiz/tilmiz-tecvid-ses-ham/kayit");
fs.mkdirSync(dir, { recursive: true });
const items = recordingList().rows.filter(r => r.p === 5).map(r => ({ f: r.f, ar: r.ar, how: r.how }));
const done = () => Object.fromEntries(items.map(it => [it.f, fs.existsSync(path.join(dir, it.f + ".webm"))]));

const page = () => `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Elifbâ kaydı</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:16px auto;padding:0 12px;background:#F1EFE9;color:#1D2328}
.card{background:#fff;border:1px solid #DAD6CC;border-radius:16px;padding:18px;text-align:center}
.ar{font-family:"Amiri Quran","Amiri","Traditional Arabic",serif;font-size:5rem;line-height:1.6;direction:rtl}
button{font:inherit;padding:10px 16px;border-radius:12px;border:1px solid #bbb;background:#fff;cursor:pointer;min-height:44px}
.p{background:#1E7A62;color:#fff;border-color:#1E7A62}.rec{background:#B8433A;color:#fff;border-color:#B8433A}
.row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}.mut{color:#5E6870}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px;margin-top:16px}
.grid button{padding:6px 0;font-family:"Amiri Quran","Traditional Arabic",serif;font-size:1.4rem}.grid .ok{border-color:#1E7A62;background:#E4F2EC}.grid .cur{outline:3px solid #E3A72F}</style></head><body>
<h2>Elifbâ kaydı <span class="mut" id="sum"></span></h2>
<p class="mut">Sessiz bir yerde, telefonu ya da mikrofonu ağzına bir karış uzaklıkta tut. “Kaydet”e bas, sesi söyle, “Bitir”e bas. Dinle; beğenirsen “Kaydet ve sonraki”. Beğenmezsen yeniden kaydet. Her kayıt kısa olsun (1–2 saniye).</p>
<div class="card"><div class="mut" id="fname"></div><div class="ar" id="ar"></div><div id="how"></div>
<div class="row"><button class="rec" id="rec">● Kaydet</button><button id="play" disabled>▶ Dinle</button><button class="p" id="save" disabled>✓ Kaydet ve sonraki</button></div>
<div class="row"><button id="prev">‹ Önceki</button><button id="old" disabled>Önceki kaydı dinle</button><button id="next">Sonraki ›</button></div></div>
<div class="grid" id="grid"></div>
<script>
const items = ${JSON.stringify(items)}; let st = ${JSON.stringify(done())}, i = items.findIndex(x => !st[x.f]); if (i < 0) i = 0;
let mr = null, chunks = [], blob = null, url = null;
const $ = s => document.querySelector(s);
function show() {
  const it = items[i]; $("#fname").textContent = it.f + (st[it.f] ? " · kaydedildi ✓" : ""); $("#ar").textContent = it.ar; $("#how").textContent = it.how;
  blob = null; $("#play").disabled = true; $("#save").disabled = true; $("#old").disabled = !st[it.f];
  $("#sum").textContent = Object.values(st).filter(Boolean).length + " / " + items.length;
  $("#grid").innerHTML = items.map((x, k) => '<button class="' + (st[x.f] ? "ok" : "") + (k === i ? " cur" : "") + '" data-k="' + k + '">' + x.ar + '</button>').join("");
}
$("#grid").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { i = +b.dataset.k; show(); } };
$("#rec").onclick = async () => {
  if (mr && mr.state === "recording") { mr.stop(); return; }
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } });
    chunks = []; mr = new MediaRecorder(s, { mimeType: "audio/webm" });
    mr.ondataavailable = e => chunks.push(e.data);
    mr.onstop = () => { s.getTracks().forEach(t => t.stop()); blob = new Blob(chunks, { type: "audio/webm" }); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); $("#rec").textContent = "● Yeniden kaydet"; $("#play").disabled = false; $("#save").disabled = false; new Audio(url).play(); };
    mr.start(); $("#rec").textContent = "■ Bitir";
  } catch (e) { alert("Mikrofon açılamadı: " + e.message); }
};
$("#play").onclick = () => url && new Audio(url).play();
$("#old").onclick = () => new Audio("/dosya/" + items[i].f + "?r=" + Math.random()).play();
$("#save").onclick = async () => { if (!blob) return; await fetch("/kaydet/" + items[i].f, { method: "POST", body: blob }); st[items[i].f] = true; $("#rec").textContent = "● Kaydet"; if (i < items.length - 1) i++; show(); };
$("#prev").onclick = () => { if (i > 0) i--; show(); };
$("#next").onclick = () => { if (i < items.length - 1) i++; show(); };
document.addEventListener("keydown", e => { if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); $("#rec").click(); } });
show();
</script></body></html>`;

http.createServer((req, res) => {
  const m = req.url.match(/^\/kaydet\/([a-z0-9_]+)$/), d = req.url.match(/^\/dosya\/([a-z0-9_]+)/);
  if (req.method === "POST" && m && items.some(x => x.f === m[1])) {
    const ch = []; req.on("data", c => ch.push(c)); req.on("end", () => { fs.writeFileSync(path.join(dir, m[1] + ".webm"), Buffer.concat(ch)); res.end("ok"); });
    return;
  }
  if (d) { const f = path.join(dir, d[1] + ".webm"); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": "audio/webm" }); return fs.createReadStream(f).pipe(res); }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(page());
}).listen(port, () => console.log(`Elifbâ kaydı: http://localhost:${port}/  (${items.length} kayıt, klasör: ${dir})`));
