// Derslerdeki kelimelerin hâfız sesi: hangi kelimelerin ayrı kaydı gerektiğini listeler ve ayet kayıtlarından keser.
// Kelimeler: örnekler (ornekler.json), okunuş soruları, ders/sözlük metinlerindeki [[sure:ayet|kelime]] alıntıları.
// Anahtar: "kelime:<sure>:<ayet>:<ilk>-<son>" (kelime sırası TJ.analyze(...).words dizinidir, 0'dan).
// Kullanım:
//   node tools/ses-kelime.mjs liste <çıktı.json>                  → kesilecek kelimeler
//   (zamanlar: tools/ses-kelime.py Whisper ile <ham>/kelime-zaman.json üretir; ses-kontrol.mjs --kelime ile kulakla düzeltilir)
//   node tools/ses-kelime.mjs kes <ham-klasörü> <çıktı-klasörü>   → kelime_SSS_AAA_II_SS.wav
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = p => JSON.parse(fs.readFileSync(path.join(root, "data", p + ".json"), "utf8"));
const Q = read("quran"), ORN = read("ornekler"), OKN = read("okunus"), DERS = read("dersler"), SZ = read("sozluk");
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, "src/tecvid.js"), "utf8") + ";this.TJ=TJ", ctx);
const TJ = ctx.TJ; TJ.setBasmala(Q.s[1][0]);
const NFD = s => s.normalize("NFD").replace(/\s+/g, " ").trim();
export const ayah = ref => { const [s, a] = ref.split(":").map(Number); const t = (Q.s[s] && Q.s[s][a - 1]) || Q.x[ref]; return t ? TJ.splitBasmala(s, a, t).t : null; };
// Alıntının ayetteki kelime aralığı (TJ.analyze kelime dizinleriyle)
export function span(ref, words) {
  const an = TJ.analyze(ayah(ref)), want = words.split(" ").map(NFD).filter(w => an.words.some(x => NFD(x.t) === w) || true);
  const W = an.words.map(w => NFD(w.t)), ws = NFD(words).split(" ").filter(w => /[\u0600-\u06FF]/.test(w) && !/^[\u06D6-\u06ED]+$/.test(w));
  for (let i = 0; i + ws.length <= W.length; i++) if (ws.every((w, j) => W[i + j] === w)) return [i, i + ws.length - 1];
  return null;
}
export const keyOf = (ref, [a, b]) => `kelime:${ref}:${a}-${b}`;
export function wordList() {
  const out = new Map(), add = (ref, words, src) => { const sp = span(ref, words); if (!sp) { console.warn("bulunamadı:", ref, words); return; } const k = keyOf(ref, sp); if (!out.has(k)) out.set(k, { key: k, ref, a: sp[0], b: sp[1], t: words, src: new Set() }); out.get(k).src.add(src); };
  // Örnekler: derste gösterilen aralık (kuralın geçtiği kelimeler; ör. iki kelimelik idğâm), app.js exQ ile aynı
  for (const [r, ref, w] of ORN) {
    const an = TJ.analyze(ayah(ref)), wi = an.words.findIndex(x => x.t === w), inst = an.rules.find(x => x.r === r && x.p[0][0] === wi);
    if (!inst) { add(ref, w, "ornek"); continue; }
    const ws = inst.p.map(p => p[0]), sp = [Math.min(...ws), Math.max(...ws)], k = keyOf(ref, sp);
    if (!out.has(k)) out.set(k, { key: k, ref, a: sp[0], b: sp[1], t: an.words.slice(sp[0], sp[1] + 1).map(x => x.t).join(" "), src: new Set() }); out.get(k).src.add("ornek");
  }
  const quotes = (x, src) => { for (const m of JSON.stringify(x).matchAll(/\[\[(\d+:\d+)\|([^\]]+)\]\]/g)) add(m[1], m[2], src); };
  quotes(OKN, "okunus"); quotes(DERS, "ders"); quotes(SZ, "sozluk");
  // Rastgele kelime seçen sorularda (harf, kalın harf, nûn/lâm sonrası harf, durak, Elifbâ) sesi eksik kalan kelimeler: data/kelime-ek.json
  const ekf = path.join(root, "data/kelime-ek.json");
  if (fs.existsSync(ekf)) for (const k of JSON.parse(fs.readFileSync(ekf, "utf8"))) { const m = k.match(/^(\d+:\d+):(\d+)-(\d+)$/), key = keyOf(m[1], [+m[2], +m[3]]); if (!out.has(key)) out.set(key, { key, ref: m[1], a: +m[2], b: +m[3], t: TJ.analyze(ayah(m[1])).words.slice(+m[2], +m[3] + 1).map(w => w.t).join(" "), src: new Set(["ek"]) }); }
  return [...out.values()].map(x => ({ ...x, src: [...x.src] }));
}
const p3 = n => String(n).padStart(3, "0"), p2 = n => String(n).padStart(2, "0");
export const fileOf = x => { const [s, a] = x.ref.split(":").map(Number); return `kelime_${p3(s)}_${p3(a)}_${p2(x.a)}_${p2(x.b)}`; };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, a1, a2] = process.argv.slice(2);
  if (cmd === "liste") {
    const L = wordList(); fs.writeFileSync(a1, JSON.stringify(L.map(x => ({ ...x, f: fileOf(x), ayet: ayah(x.ref), kelimeler: TJ.analyze(ayah(x.ref)).words.map(w => w.t) })), null, 1));
    console.log(L.length, "kelime;", new Set(L.map(x => x.ref)).size, "ayet");
  } else if (cmd === "kes") {
    const FF = process.env.FFMPEG || "ffmpeg", Z = JSON.parse(fs.readFileSync(path.join(a1, "kelime-zaman.json"), "utf8")); fs.mkdirSync(a2, { recursive: true }); let n = 0;
    for (const z of Object.values(Z)) {
      if (z.start == null || z.end <= z.start) continue;
      const [s, a] = z.ref.split(":").map(Number), src = path.join(a1, "ayet", `ayet_${p3(s)}_${p3(a)}.wav`);
      const r = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-y", "-ss", String(z.start), "-to", String(z.end), "-i", src, "-ac", "1", "-ar", "48000", path.join(a2, z.f + ".wav")]);
      if (r.status === 0) n++;
    }
    console.log(n, "kelime kesildi →", a2);
  }
}
