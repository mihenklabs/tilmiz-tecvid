// Elifbâ harf adları ve harekeli heceler için ElevenLabs denemesi (Tilmiz'in tools/tts/elevenlabs.mjs yöntemi).
// API anahtarı YALNIZCA ortam değişkeninden okunur (ELEVENLABS_API_KEY); hiçbir dosyaya, loga ya da çıktıya yazılmaz.
// Depo herkese açık: anahtarı hiçbir dosyaya koyma.
//
// Kullanım (PowerShell; kullanıcı değişkeni bu pencereye alınır, ekrana basılmaz):
//   $env:ELEVENLABS_API_KEY = [Environment]::GetEnvironmentVariable('ELEVENLABS_API_KEY','User'); node tools/tts-elifba.mjs kota
//   node tools/tts-elifba.mjs liste              → eksik harf adı + hece kayıtları ve karakter sayısı (istek göndermez)
//   … node tools/tts-elifba.mjs sesler [ad]       → hesaptaki sesler (ada göre süz)
//   … node tools/tts-elifba.mjs ornek <ses_id>    → birkaç harf ve hece, yazım biçimleri karşılaştırmalı → D:/Claude/tmp/el-elifba
// Toplu üretim kullanıcı örneği dinleyip onaylamadan yapılmaz.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.elevenlabs.io/v1";
const MODEL = "eleven_multilingual_v2";
const KEY = process.env.ELEVENLABS_API_KEY || "";
const OUT = process.env.EL_OUT || "D:/Claude/tmp/el-elifba";
// Konuşma hızı (ElevenLabs voice_settings.speed, 0,7–1,2): kullanıcı 1,0’ı hızlı buldu (20 Ara) → --hiz 0.75 gibi
const hi = process.argv.indexOf("--hiz"), SPEED = hi > 0 ? +process.argv[hi + 1] : 1;
const HAM = "D:/Tilmiz/tilmiz-tecvid-ses-ham";
const ELF = JSON.parse(fs.readFileSync(path.join(root, "data/elifba.json"), "utf8"));
const chars = s => [...s].length;

// Harflerin Arapça adları (harekeli, sonu vakıfla). Uygulamadaki Türkçe adlar (Be, Te…) Türk elifbâ geleneği; TTS Arapça okur (bâ, tâ…).
export const AD = { "ا": "أَلِفْ", "ب": "بَاءْ", "ت": "تَاءْ", "ث": "ثَاءْ", "ج": "جِيمْ", "ح": "حَاءْ", "خ": "خَاءْ", "د": "دَالْ", "ذ": "ذَالْ", "ر": "رَاءْ", "ز": "زَايْ",
  "س": "سِينْ", "ش": "شِينْ", "ص": "صَادْ", "ض": "ضَادْ", "ط": "طَاءْ", "ظ": "ظَاءْ", "ع": "عَيْنْ", "غ": "غَيْنْ", "ف": "فَاءْ", "ق": "قَافْ", "ك": "كَافْ", "ل": "لَامْ",
  "م": "مِيمْ", "ن": "نُونْ", "و": "وَاوْ", "ه": "هَاءْ", "ي": "يَاءْ", "ء": "هَمْزَةْ" };

// ses-liste.mjs ile aynı anahtarlar: harfad:X (29) ve hece:بَ (3 × 28)
export function items() {
  const out = [];
  for (const ch of [...ELF.harfler.map(r => r[0]), "ء"]) out.push({ k: "harfad:" + ch, ch, ar: AD[ch] || ch });
  for (const r of ELF.harfler) for (const [mk, h] of [["\u064E", 2], ["\u0650", 3], ["\u064F", 4]]) { const syl = (r[0] === "ا" ? (h === 3 ? "إ" : "أ") : r[0]) + mk; out.push({ k: "hece:" + syl, ch: r[0], ar: syl, tr: r[h] }); }
  return out;
}
const done = it => { const f = it.k.replace(":", "_"); return ["kayit", "el"].some(d => fs.existsSync(path.join(HAM, d, f + ".webm")) || fs.existsSync(path.join(HAM, d, f + ".mp3"))); };

function need() { if (!KEY) { console.error("ELEVENLABS_API_KEY ortam değişkeni yok (anahtarı dosyaya yazma)."); process.exit(1); } }
async function api(p, opt = {}) {
  const r = await fetch(API + p, { ...opt, headers: { "xi-api-key": KEY, ...(opt.headers || {}) } });
  if (!r.ok) { const t = await r.text(); throw new Error(`${r.status} ${t.slice(0, 300)}`); }
  return r;
}
async function tts(voice, text, f) {
  if (fs.existsSync(f)) return;
  const r = await api(`/text-to-speech/${voice}?output_format=mp3_44100_128`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, model_id: MODEL, language_code: "ar", ...(SPEED !== 1 ? { voice_settings: { speed: SPEED } } : {}) }) });
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
}

const cmd = process.argv[2] || "liste";
if (cmd === "liste") {
  const all = items(), todo = all.filter(x => !done(x));
  const n = a => a.reduce((s, x) => s + chars(x.ar), 0);
  const ad = todo.filter(x => x.k.startsWith("harfad")), he = todo.filter(x => x.k.startsWith("hece"));
  console.log(`Eksik: ${ad.length} harf adı (${n(ad)} karakter) + ${he.length} hece (${n(he)} karakter) = ${todo.length} kayıt, ${n(todo)} karakter`);
  console.log("Bağlamlı okutma (ör. hece × 3) yaklaşık 3–4 katı karakter harcar.");
} else if (cmd === "kota") {
  need();
  const j = await (await api("/user/subscription")).json();
  console.log(`Plan: ${j.tier} · kullanılan ${j.character_count}/${j.character_limit} · kalan ${j.character_limit - j.character_count}`);
} else if (cmd === "sesler") {
  need();
  const q = (process.argv[3] || "").toLowerCase();
  const j = await (await api("/voices")).json();
  for (const v of j.voices) if (!q || v.name.toLowerCase().includes(q)) console.log(v.voice_id, "|", v.name, "|", v.category);
} else if (cmd === "ornek") {
  need();
  const voice = process.argv[3]; if (!voice) { console.error("ses kimliği ver"); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  // Harf adı: harekeli ad (A) ve çıplak harf (B; TTS adını okur mu?)
  const H = ["ب", "ح", "خ", "ع", "ق", "ص", "ض", "ظ"];
  // Hece: (A) tek başına, (B) üç kez virgülle (ortadaki kesilir), (C) hece + sakin hâ ile kısa bitiş
  const S = ["بَ", "بِ", "بُ", "عَ", "قِ", "صُ", "ظَ", "حِ"];
  const rows = [];
  for (const ch of H) rows.push({ g: "Harf adı", ar: ch, v: [["A harekeli ad", AD[ch]], ["B çıplak harf", ch]] });
  for (const s of S) rows.push({ g: "Hece", ar: s, v: [["A tek başına", s], ["B üç kez", `${s}، ${s}، ${s}`], ["C ـهْ ile", s + "هْ"]] });
  let used = 0, k = 0;
  for (const r of rows) for (const v of r.v) { v.f = `o${String(++k).padStart(2, "0")}.mp3`; used += chars(v[1]); await tts(voice, v[1], path.join(OUT, v.f)); }
  const td = r => `<tr><td class="ar">${r.ar}</td>${r.v.map(v => `<td><div class="mut">${v[0]} · <span class="ar2">${v[1]}</span></div><audio controls preload="none" src="${v.f}"></audio></td>`).join("")}</tr>`;
  fs.writeFileSync(path.join(OUT, "index.html"), `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>ElevenLabs Elifbâ örneği</title><style>body{font-family:system-ui;max-width:1100px;margin:16px auto;padding:0 10px}td{padding:6px;border-bottom:1px solid #ddd;vertical-align:top}.ar{font-size:2em;font-family:Amiri,serif}.ar2{font-family:Amiri,serif;font-size:1.2em}.mut{color:#5E6870;font-size:.85em}audio{width:200px}</style>
<h2>ElevenLabs Elifbâ örneği (Mazen, ${MODEL}, hız ${SPEED})</h2><p>Her satırda aynı harf ya da hece farklı yazımlarla okutuldu. Hangisi doğru ve düzgün? “Üç kez” biçiminde ortadaki hece kesilip kullanılır.</p>
<h3>Harf adları</h3><table>${rows.filter(r => r.g === "Harf adı").map(td).join("")}</table><h3>Heceler</h3><table>${rows.filter(r => r.g === "Hece").map(td).join("")}</table></html>`);
  console.log(`${k} kayıt → ${OUT} (yaklaşık ${used} karakter)`);
}
