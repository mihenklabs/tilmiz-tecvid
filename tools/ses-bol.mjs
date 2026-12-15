// Sure sure kıraat kayıtlarını ayetlere böler (ffmpeg gerekir).
// Kullanım: node tools/ses-bol.mjs <sure-klasörü> <çıktı-klasörü> [--sure 112,113] [--bas 1]
//   <sure-klasörü>: 001.mp3, 078.mp3 … (tools/ses-commons.mjs indirir)
//   <çıktı-klasörü>: ayet_SSS_AAA.wav ve besmele.wav (tools/ses-paketi.mjs'in girdisi) + bolme-raporu.json
// Yöntem: ffmpeg silencedetect ile sessizlikler bulunur. Kayıttaki birimler (besmele + ayetler; varsa başta isti‘âze) sırayla dizilir.
// Kesim yerleri dinamik programlamayla seçilir: uzun sessizlikler ödüllendirilir, birim süresinin ayet metninin
// uzunluğuyla orantısından sapması cezalandırılır. Oran dışı kalan birimler “şüpheli” diye raporlanır; kulakla denetlenmelidir.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Q = JSON.parse(fs.readFileSync(path.join(root, "data/quran.json"), "utf8"));
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, "src/tecvid.js"), "utf8") + ";this.TJ=TJ", ctx);
const TJ = ctx.TJ; TJ.setBasmala(Q.s[1][0]);
const p3 = n => String(n).padStart(3, "0");
// Uygulamada olmayan sureler (bütün Kur’an yerel bölme) için metin kaynak/tanzil-uthmani-1.1.txt dosyasından okunur (değiştirilmeden)
let TZ = null;
const suraText = s => { if (Q.s[s]) return Q.s[s]; if (!TZ) { TZ = {}; const f = path.join(root, "kaynak/tanzil-uthmani-1.1.txt"); if (!fs.existsSync(f)) throw new Error("kaynak/tanzil-uthmani-1.1.txt yok"); for (const l of fs.readFileSync(f, "utf8").split("\n")) { const m = l.split("|"); if (m.length === 3) (TZ[m[0]] = TZ[m[0]] || []).push(m[2].replace(/\r$/, "")); } } return TZ[s]; };
const FF = process.env.FFMPEG || "ffmpeg";

// Metnin okunma süresine kaba ölçü: okunan harf sayısı + uzatmalar (med harfi 1, uzun med 3 birim daha), ayet sonu durağı
export function weight(text) {
  const an = TJ.analyze(text); let w = 0;
  for (const wd of an.words) wd.cl.forEach((c, i) => { if (TJ.spoken(wd.cl, i)) w += 1; });
  for (const r of an.rules) { if (r.r === "med_tabii" || r.r === "med_bedel" || r.r === "med_sila_k" || r.r === "med_ivaz") w += 1; else if (r.r.startsWith("med_")) w += 3; else if (r.r === "gunne" || r.r === "ihfa" || r.r === "iklab" || r.r === "idgam_g") w += 0.5; }
  return w + 4;
}
function silences(file, noise = -38, d = 0.18) {
  const r = spawnSync(FF, ["-hide_banner", "-nostats", "-i", file, "-af", `silencedetect=noise=${noise}dB:d=${d}`, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 << 20 });
  const err = r.stderr || "", out = [];
  const dur = (() => { const m = err.match(/Duration: (\d+):(\d+):([\d.]+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; })();
  let st = null;
  for (const l of err.split(/\r?\n/)) { let m; if ((m = l.match(/silence_start: ([\d.]+)/))) st = +m[1]; else if ((m = l.match(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/)) && st !== null) { out.push({ a: st, b: +m[1], d: +m[2] }); st = null; } }
  return { dur, sil: out };
}
// K birim için K-1 kesim seç (sessizliklerin ortası); başta ve sondaki sessizlikler konuşma dışı
export function chooseCuts(sil, dur, weights) {
  const K = weights.length;
  const lead = sil.length && sil[0].a < 0.05 ? sil[0].b : 0, tail = sil.length && sil[sil.length - 1].b > dur - 0.05 ? sil[sil.length - 1].a : dur;
  const cand = sil.filter(s => s.a > lead + 0.3 && s.b < tail - 0.3);
  const speech = tail - lead, W = weights.reduce((a, b) => a + b, 0), exp = weights.map(w => speech * w / W);
  const m = cand.length;
  if (m < K - 1) return null;
  const pos = [lead, ...cand.map(c => (c.a + c.b) / 2), tail]; // 0: başlangıç, 1..m: adaylar, m+1: son
  const pen = (k, i, j) => { const len = pos[j] - pos[i], e = exp[k]; const x = Math.log(len / e); return 6 * x * x; };
  const gain = i => Math.log(1 + 4 * cand[i - 1].d) * 3;
  const NEG = -1e18, dp = Array.from({ length: K }, () => new Float64Array(m + 2).fill(NEG)), bk = Array.from({ length: K }, () => new Int32Array(m + 2).fill(-1));
  for (let j = 1; j <= m; j++) dp[0][j] = gain(j) - pen(0, 0, j);
  for (let k = 1; k < K - 1; k++) for (let j = k + 1; j <= m; j++) { let best = NEG, bi = -1; for (let i = k; i < j; i++) { if (dp[k - 1][i] === NEG) continue; const v = dp[k - 1][i] - pen(k, i, j); if (v > best) { best = v; bi = i; } } if (bi >= 0) { dp[k][j] = best + gain(j); bk[k][j] = bi; } }
  let best = NEG, bi = -1;
  if (K === 1) return { cuts: [], lead, tail, exp, score: -pen(0, 0, m + 1) };
  for (let i = K - 1; i <= m; i++) { if (dp[K - 2][i] === NEG) continue; const v = dp[K - 2][i] - pen(K - 1, i, m + 1); if (v > best) { best = v; bi = i; } }
  if (bi < 0) return null;
  const idx = []; for (let k = K - 2, j = bi; k >= 0; k--) { idx.unshift(j); j = bk[k][j]; }
  return { cuts: idx.map(i => cand[i - 1]), lead, tail, exp, score: best };
}

export function splitSura(file, s, outDir, { withBasmala = s !== 1 && s !== 9, istiaze = false } = {}) {
  const ayahs = suraText(s).map((t, k) => TJ.splitBasmala(s, k + 1, t).t);
  const units = [...(istiaze ? [{ key: "istiaze", w: weight("أَعُوذُ بِٱللَّهِ مِنَ ٱلشَّيْطَـٰنِ ٱلرَّجِيمِ") }] : []), ...(withBasmala ? [{ key: "besmele", w: weight(Q.s[1][0]) }] : []), ...ayahs.map((t, k) => ({ key: `ayet_${p3(s)}_${p3(k + 1)}`, w: weight(t) }))];
  // Eşik uyarlanır: birim sayısının en az 1,3 katı sessizlik bulunana kadar gürültü eşiği yükseltilir; en iyi puanlı bölme seçilir
  let best = null;
  for (const [noise, d] of [[-38, 0.18], [-35, 0.18], [-32, 0.16], [-29, 0.15], [-26, 0.14], [-23, 0.12]]) {
    const { dur, sil } = silences(file, noise, d);
    if (sil.length < units.length - 1) continue;
    const r0 = chooseCuts(sil, dur, units.map(u => u.w));
    if (r0 && (!best || r0.score > best.r.score)) best = { r: r0, dur, sil, noise };
    if (r0 && sil.length >= 1.3 * units.length) break;
  }
  if (!best) return { s, ok: false, why: `yeterli sessizlik bulunamadı (${units.length} birim)` };
  const { r, dur, sil } = best;
  // Bağımsız denetim: seçilen kesimlerin en kısası seçilmeyen iç sessizliklerin en uzunundan uzunsa bölme nettir
  const chosen = new Set(r.cuts), inner = sil.filter(x => x.a > r.lead + 0.3 && x.b < r.tail - 0.3);
  const secMin = r.cuts.length ? Math.min(...r.cuts.map(c => c.d)) : 0, atlMax = Math.max(0, ...inner.filter(x => !chosen.has(x)).map(x => x.d));
  const edges = [r.lead, ...r.cuts.map(c => (c.a + c.b) / 2), r.tail], rep = [];
  units.forEach((u, k) => {
    // Birim, önceki sessizliğin bitişinden sonraki sessizliğin başlangıcına kadar (kısa paylarla)
    const a = Math.max(0, (k === 0 ? r.lead : r.cuts[k - 1].b) - 0.15), b = Math.min(dur, (k === units.length - 1 ? r.tail : r.cuts[k].a) + 0.2);
    const ratio = (edges[k + 1] - edges[k]) / r.exp[k];
    rep.push({ key: u.key, a: +a.toFixed(2), b: +b.toFixed(2), oran: +ratio.toFixed(2), suphe: ratio < 0.55 || ratio > 1.8 });
    if (outDir && u.key !== "istiaze") {
      const target = path.join(outDir, u.key + ".wav");
      if (u.key === "besmele" && fs.existsSync(target)) return;
      spawnSync(FF, ["-y", "-loglevel", "error", "-ss", String(a), "-to", String(b), "-i", file, "-ac", "1", "-ar", "48000", target]);
    }
  });
  const atlanan = inner.filter(x => !chosen.has(x) && x.d > secMin).map(x => { const mid = (x.a + x.b) / 2, k = edges.findIndex((e, i) => i < edges.length - 1 && mid > e && mid < edges[i + 1]); return { sn: +x.a.toFixed(1), d: +x.d.toFixed(2), birim: units[k] ? units[k].key : "?" }; });
  return { s, ok: true, net: secMin > atlMax, atlanan, secilenMin: +secMin.toFixed(2), atlananMax: +atlMax.toFixed(2), dur: +dur.toFixed(1), esik: best.noise, sessizlik: sil.length, birim: units.length, suphe: rep.filter(x => x.suphe).map(x => x.key), birimler: rep };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < args.length; i++) { if (args[i] === "--sure") opt.sure = args[++i].split(",").map(Number); else if (args[i] === "--istiaze") opt.ist = new Set(args[++i].split(",").map(Number)); else pos.push(args[i]); }
  const [inDir, outDir] = pos.map(p => path.resolve(p));
  if (!inDir || !outDir) { console.error("Kullanım: node tools/ses-bol.mjs <sure-klasörü> <çıktı-klasörü> [--sure 1,112] [--istiaze 1]"); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });
  const files = fs.readdirSync(inDir).filter(f => /^\d{3}\.(mp3|wav)$/.test(f)).map(f => +f.slice(0, 3)).filter(s => !opt.sure || opt.sure.includes(s)).sort((a, b) => a - b);
  const all = [];
  for (const s of files) {
    // Kayıt başında euzü besmele (istiâze) olabilir: iki ihtimal de denenir; net olan, değilse oranları daha tutarlı olan seçilir
    const f = [".mp3", ".wav"].map(e => path.join(inDir, p3(s) + e)).find(x => fs.existsSync(x)), spread = x => x.ok ? Math.max(...x.birimler.map(b => Math.abs(Math.log(b.oran)))) : 1e9;
    const cands = (opt.ist ? [opt.ist.has(s)] : [false, true]).map(ist => ({ ist, r: splitSura(f, s, null, { istiaze: ist }) })).filter(c => c.r.ok);
    cands.sort((x, y) => (y.r.net - x.r.net) || (spread(x.r) - spread(y.r)));
    const pickIst = cands.length ? cands[0].ist : false;
    const r = Object.assign(splitSura(f, s, outDir, { istiaze: pickIst }), { istiaze: pickIst });
    all.push(r);
    console.log(`${s} ${Q.names[s] || ""}: ${r.ok ? `${r.istiaze ? "istiâzeli, " : ""}${r.birim} birim, ${r.sessizlik} sessizlik, ${r.net ? "net" : `belirsiz (seçilen en kısa ${r.secilenMin} sn, atlanan en uzun ${r.atlananMax} sn)`}${r.suphe.length ? ", şüpheli: " + r.suphe.join(" ") : ""}` : "BÖLÜNEMEDİ: " + r.why}`);
  }
  fs.writeFileSync(path.join(outDir, "bolme-raporu.json"), JSON.stringify(all, null, 1) + "\n");
}
