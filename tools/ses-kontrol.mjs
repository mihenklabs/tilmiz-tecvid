// Ses bölmesini kulakla denetleme ve düzeltme sayfası (yerel; yalnızca bu bilgisayarda çalışır).
// Uygulamanın ihtiyaç duyduğu, Fâtiha/Amme dışındaki ayetler (+ verilen sureler) sure kaydından çalınır; başlangıç ve bitiş
// ±0,1 / ±0,5 sn kaydırılabilir, “Doğru” işaretlenir. Kararlar <ham>/kontrol.json'a yazılır.
// Kullanım:
//   node tools/ses-kontrol.mjs <ham-klasörü> [--sure 89] [--port 8096]     → http://localhost:8096/ (sayfa)
//   node tools/ses-kontrol.mjs <ham-klasörü> --uygula <ayet-klasörü>       → bütün ayetleri (düzeltilmiş sürelerle) kesip ayet_SSS_AAA.wav yazar
// <ham-klasörü>: commons/ (sure kayıtları) ve bolum/bolme-raporu.json (tools/ses-bol.mjs çıktısı) içerir.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { FILTRE } from "./ses-filtre.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Q = JSON.parse(fs.readFileSync(path.join(root, "data/quran.json"), "utf8"));
const args = process.argv.slice(2), opt = { port: 8096 }, pos = [];
for (let i = 0; i < args.length; i++) { if (args[i] === "--sure") opt.sure = args[++i].split(",").map(Number); else if (args[i] === "--port") opt.port = +args[++i]; else if (args[i] === "--uygula") opt.uygula = path.resolve(args[++i]); else if (args[i] === "--kelime") opt.kelime = true; else pos.push(args[i]); }
const ham = path.resolve(pos[0] || "D:/Tilmiz/tilmiz-tecvid-ses-ham");
const p3 = n => String(n).padStart(3, "0");
const kf = path.join(ham, opt.kelime ? "kelime-zaman.json" : "kontrol.json");
const K = fs.existsSync(kf) ? JSON.parse(fs.readFileSync(kf, "utf8")) : {};
const rapor = JSON.parse(fs.readFileSync(path.join(ham, "bolum/bolme-raporu.json"), "utf8"));
const FF = process.env.FFMPEG || "ffmpeg";
const rawOf = s => [".mp3", ".wav"].map(e => path.join(ham, "commons", p3(s) + e)).find(f => fs.existsSync(f));
// MP3 kaynaklar bir kez WAV'a çözülür (ham/wav/SSS.wav): VBR MP3'te ffmpeg'in girdi atlaması (-ss) yaklaşık; WAV'da örnek doğruluğunda
const vbrC = {};
const isVbr = f => vbrC[f] ?? (vbrC[f] = new Set((spawnSync(FF.replace(/ffmpeg(\.exe)?$/i, m => m.replace("ffmpeg", "ffprobe")), ["-v", "error", "-select_streams", "a", "-show_entries", "frame=pkt_size", "-read_intervals", "%+#300", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout || "").split(/\s+/).filter(Boolean)).size > 2);
function audioOf(s) {
  const f = rawOf(s); if (!f || f.endsWith(".wav") || !isVbr(f)) return f;
  const w = path.join(ham, "wav", p3(s) + ".wav");
  if (!fs.existsSync(w)) { fs.mkdirSync(path.dirname(w), { recursive: true }); const r = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-y", "-i", f, "-ac", "1", "-ar", "24000", w + ".part.wav"]); if (r.status !== 0) throw new Error("çözülemedi: " + f); fs.renameSync(w + ".part.wav", w); }
  return w;
}

// Denetlenecek ayetler: quran.json'daki tek ayetler (x) + istenen surelerin bütün ayetleri
const want = [...Object.keys(Q.x)];
for (const s of opt.sure || []) { const r = rapor.find(x => x.s === s); if (r) for (const b of r.birimler) if (b.key.startsWith("ayet_")) want.push(`${s}:${+b.key.slice(-3)}`); }
const BSM = Q.s[1][0];
const text = ref => { const [s, a] = ref.split(":").map(Number); const t = (Q.s[s] && Q.s[s][a - 1]) || Q.x[ref] || ""; return a === 1 && s !== 1 && t.startsWith(BSM) ? t.slice(BSM.length).trim() : t; }; // besmele ayrı birim
let items = opt.kelime
  // Kelime kipi (--kelime): tools/ses-kelime.py'nin Whisper zamanları; ses kaynağı ayet kaydı (ham/ayet), kararlar kelime-zaman.json'a
  ? Object.entries(K).map(([key, z]) => { const [s, a] = z.ref.split(":").map(Number); return { key, ref: z.ref, s, a, t: z.t, sub: text(z.ref), name: (Q.names[s] || "Sure " + s) + " " + a, start: z.start, end: z.end, src: path.join(ham, "ayet", `ayet_${p3(s)}_${p3(a)}.wav`), oto: { oran: z.guven, suphe: z.guven < 0.8 }, ok: !!z.ok, el: !!z.el, not: z.not || "" }; }).sort((x, y) => (x.oto.oran - y.oto.oran) || x.s - y.s || x.a - y.a) // güveni düşük olanlar önce
  : [...new Set(want)].map(ref => {
  const [s, a] = ref.split(":").map(Number), r = rapor.find(x => x.s === s), b = r && r.birimler.find(x => x.key === `ayet_${p3(s)}_${p3(a)}`);
  const k = K[ref] || {};
  return { key: ref, ref, s, a, t: text(ref), name: (Q.names[s] || "Sure " + s) + " " + a, start: k.start ?? (b && b.a), end: k.end ?? (b && b.b), oto: b ? { a: b.a, b: b.b, oran: b.oran, suphe: b.suphe } : null, ok: !!k.ok, not: k.not || "" };
}).filter(x => x.start != null).sort((x, y) => x.s - y.s || x.a - y.a);;
items.forEach((it, i) => it.id = i);

if (opt.uygula && opt.kelime) {
  const FF = process.env.FFMPEG || "ffmpeg"; fs.mkdirSync(opt.uygula, { recursive: true }); let n = 0;
  for (const it of items) { if (it.end <= it.start + 0.1 || !K[it.key].el) continue; /* yalnızca kullanıcının dinlediği kelimeler */ const r = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-y", "-ss", String(it.start), "-to", String(it.end), "-i", it.src, "-ac", "1", "-ar", "48000", path.join(opt.uygula, K[it.key].f + ".wav")]); if (r.status === 0) n++; }
  console.log(`${n} kelime kesildi → ${opt.uygula} (hiç dokunulmayan: ${items.filter(x => !K[x.key].el).length})`); process.exit(0);
}
if (opt.uygula) {
  const FF = process.env.FFMPEG || "ffmpeg"; fs.mkdirSync(opt.uygula, { recursive: true }); let n = 0;
  for (const it of items) {
    if (it.end <= it.start + 0.5) { console.log("atlandı (süre geçersiz):", it.ref); continue; }
    const out = path.join(opt.uygula, `ayet_${p3(it.s)}_${p3(it.a)}.wav`);
    const r = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-y", "-ss", String(it.start), "-to", String(it.end), "-i", audioOf(it.s), "-ac", "1", "-ar", "48000", out]);
    if (r.status !== 0) throw new Error("ffmpeg: " + it.ref); n++;
  }
  console.log(`${n} ayet kesildi → ${opt.uygula} (hiç dokunulmayan, otomatik kesimle: ${items.filter(x => !K[x.ref]).map(x => x.ref).join(" ") || "yok"})`);
  process.exit(0);
}

const page = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ses kontrolü</title>
<style>body{font-family:system-ui,sans-serif;max-width:860px;margin:16px auto;padding:0 12px;background:#F1EFE9;color:#1D2328}
.it{background:#fff;border:1px solid #DAD6CC;border-radius:12px;padding:10px 14px;margin:10px 0}.it.ok{border-color:#1E7A62;box-shadow:inset 4px 0 #1E7A62}
.ar{font-family:"Amiri Quran","Amiri","Traditional Arabic",serif;font-size:1.6em;direction:rtl;line-height:2}
.row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}button{font:inherit;padding:6px 10px;border-radius:8px;border:1px solid #bbb;background:#fff;cursor:pointer}
button.p{background:#1E7A62;color:#fff;border-color:#1E7A62}.t{font-variant-numeric:tabular-nums;min-width:68px;text-align:center}.mut{color:#5E6870;font-size:.9em}.ar.sub{font-size:1.05em;color:#5E6870;line-height:1.7}
.warn{color:#B8433A}input[type=text]{flex:1;min-width:160px;padding:6px;border-radius:8px;border:1px solid #bbb;font:inherit}</style></head><body>
<h2>Ses kontrolü <span class="mut" id="sum"></span></h2>
<p class="mut">▶ Dinle, pakete girecek dosyanın aynısını çalar (kesim + sessizlik kırpma + ses eşitleme). Başı ya da sonu yanlışsa düğmelerle kaydır: her basışta yeni kesim baştan sona çalar. “Başın çevresi / Sonun çevresi” kesim yerinin önünü ve arkasını işlemsiz dinletir. Her değişiklik kendiliğinden kaydedilir.</p>
<p id="err" style="color:#B8433A"></p><div id="list"></div>
<script>
const items = ${JSON.stringify(items.map(({ src, ...x }) => x))};
const au = new Audio(); let stopAt = null, cur = null;
au.onerror = () => { document.getElementById("err").textContent = "Ses yüklenemedi (" + (au.error && au.error.code) + "). Sayfayı yenile."; };
au.ontimeupdate = () => { if (stopAt != null && au.currentTime >= stopAt) { au.pause(); stopAt = null; } };
// Parça sunucuda ffmpeg ile kesilir: duyulan yer, sonra kesilecek yerin aynısı (tarayıcı VBR MP3'te saniyeyi yaklaşık bulur)
function play(it, a, b, raw) { stopAt = null; au.src = "/parca/" + it.id + "?a=" + a.toFixed(2) + "&b=" + b.toFixed(2) + (raw ? "&ham=1" : "") + "&r=" + Math.random(); au.play().catch(e => { document.getElementById("err").textContent = "Ses çalınamadı: " + e.message + ". Sayfayı yenileyip tekrar dene; olmazsa Chrome’da aç."; }); }
function save(it) { fetch("/kaydet", { method: "POST", body: JSON.stringify({ key: it.key, start: +it.start.toFixed(2), end: +it.end.toFixed(2), ok: it.ok, not: it.not }) }); sum(); }
function sum() { document.getElementById("sum").textContent = items.filter(x => x.ok).length + " / " + items.length + " onaylı"; }
const f = x => x.toFixed(2);
function render() {
  const only = (new URLSearchParams(location.search).get("ref") || "").split(",").filter(Boolean), qs = new URLSearchParams(location.search), yeni = qs.has("yeni") || (!qs.has("hepsi") && items.some(x => !x.el)); /* dinlenmemiş varsa yalnızca onlar; ?hepsi=1 hepsini gösterir */
  document.getElementById("list").innerHTML = items.map((it, i) => (only.length && !only.includes(it.ref) && !only.includes(it.key)) || (yeni && it.el) ? "" : \`<div class="it \${it.ok ? "ok" : ""}" id="i\${i}"><b>\${it.name}</b> <span class="mut">\${it.oto ? "otomatik oran " + it.oto.oran + (it.oto.suphe ? ' · <span class="warn">şüpheli</span>' : "") : ""}</span>
  <div class="ar">\${it.t}</div>\${it.sub ? '<div class="ar sub">' + it.sub + '</div>' : ""}
  <div class="row"><button class="p" data-a="play" data-i="\${i}">▶ Dinle</button><button data-a="head" data-i="\${i}">Başın çevresi</button><button data-a="tail" data-i="\${i}">Sonun çevresi</button><button data-a="stop">■</button></div>
  <div class="row">Baş: <button data-a="s" data-d="-30" data-i="\${i}">−30</button><button data-a="s" data-d="-5" data-i="\${i}">−5</button><button data-a="s" data-d="-0.5" data-i="\${i}">−0,5</button><button data-a="s" data-d="-0.1" data-i="\${i}">−0,1</button><span class="t">\${f(it.start)}</span><button data-a="s" data-d="0.1" data-i="\${i}">+0,1</button><button data-a="s" data-d="0.5" data-i="\${i}">+0,5</button><button data-a="s" data-d="5" data-i="\${i}">+5</button><button data-a="s" data-d="30" data-i="\${i}">+30</button>
  &nbsp; Son: <button data-a="e" data-d="-30" data-i="\${i}">−30</button><button data-a="e" data-d="-5" data-i="\${i}">−5</button><button data-a="e" data-d="-0.5" data-i="\${i}">−0,5</button><button data-a="e" data-d="-0.1" data-i="\${i}">−0,1</button><span class="t">\${f(it.end)}</span><button data-a="e" data-d="0.1" data-i="\${i}">+0,1</button><button data-a="e" data-d="0.5" data-i="\${i}">+0,5</button><button data-a="e" data-d="5" data-i="\${i}">+5</button><button data-a="e" data-d="30" data-i="\${i}">+30</button></div>
  <div class="row"><label><input type="checkbox" data-a="ok" data-i="\${i}" \${it.ok ? "checked" : ""}> ✓ Doğru</label><input type="text" data-a="not" data-i="\${i}" placeholder="Not (ör. sonunda sonraki ayetin başı var)" value="\${it.not.replace(/"/g, "&quot;")}"></div></div>\`).join("");
  sum();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b || b.type === "checkbox" || b.type === "text") return; const it = items[b.dataset.i], a = b.dataset.a;
  if (a === "stop") { au.pause(); return; }
  if (a === "play") play(it, it.start, it.end); else if (a === "head") play(it, Math.max(0, it.start - 2), it.start + 1, 1); else if (a === "tail") play(it, Math.max(0, it.end - 1), it.end + 2, 1);
  else if (a === "s" || a === "e") { const d = +b.dataset.d; if (a === "s") it.start = Math.round(Math.min(it.end - 0.05, Math.max(0, it.start + d)) * 100) / 100; else it.end = Math.round(Math.max(it.start + 0.05, it.end + d) * 100) / 100; save(it); const c = document.getElementById("i" + b.dataset.i); c.querySelectorAll(".t")[0].textContent = f(it.start); c.querySelectorAll(".t")[1].textContent = f(it.end); play(it, it.start, it.end); } });
document.addEventListener("change", e => { const b = e.target; const it = items[b.dataset.i]; if (!it) return; if (b.dataset.a === "ok") { it.ok = b.checked; b.closest(".it").classList.toggle("ok", it.ok); } else if (b.dataset.a === "not") it.not = b.value; save(it); });
render();
</script></body></html>`;

http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/kaydet") {
    let body = ""; req.on("data", c => body += c); req.on("end", () => { const d = JSON.parse(body); K[d.key] = Object.assign(K[d.key] || {}, { start: d.start, end: d.end, ok: d.ok, not: d.not, el: 1 }); fs.writeFileSync(kf, JSON.stringify(K, null, 1) + "\n"); res.end("ok"); });
    return;
  }
  const pm = req.url.match(/^\/parca\/(\d+)\?a=([\d.]+)&b=([\d.]+)/), raw = /[?&]ham=1/.test(req.url);
  if (pm) { // istenen aralık ffmpeg ile (örnek doğruluğunda) kesilip WAV olarak verilir
    const it = items[+pm[1]], f = it && (it.src || audioOf(it.s)); if (!f || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    const r = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-ss", pm[2], "-to", pm[3], "-i", f, "-ac", "1", ...(raw ? [] : ["-af", FILTRE]), "-ar", "24000", "-f", "wav", "-"], { maxBuffer: 256 << 20 });
    res.writeHead(200, { "Content-Type": "audio/wav", "Content-Length": r.stdout.length }); return res.end(r.stdout);
  }
  const m = req.url.match(/^\/sure\/(\d+)$/);
  if (m) { // aralık (Range) destekli ses dosyası: uzun kayıtta istenen saniyeye atlanabilsin
    const f = audioOf(+m[1]); if (!f) { res.writeHead(404); return res.end(); }
    const size = fs.statSync(f).size, type = f.endsWith(".wav") ? "audio/wav" : "audio/mpeg", r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
    if (r) { const a = r[1] ? +r[1] : 0, b = r[2] ? +r[2] : size - 1; res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${a}-${b}/${size}`, "Accept-Ranges": "bytes", "Content-Length": b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(res); }
    else { res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" }); fs.createReadStream(f).pipe(res); }
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(page);
}).listen(opt.port, () => console.log(`Ses kontrolü: http://localhost:${opt.port}/  (${items.length} ayet, kararlar: ${kf})`));
