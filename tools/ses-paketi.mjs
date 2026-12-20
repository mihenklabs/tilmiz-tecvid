// Hâfız kayıtlarından uygulamanın ses paketini hazırlar (src/ses.js'in okuduğu biçim).
// Kullanım: node tools/ses-paketi.mjs <kayıt-klasörü> [çıktı-klasörü=dist/ses] [--okuyan "Ad"] [--lisans "CC BY 4.0"]
//   - Dosya adları docs/ses-kaydi/liste.md'deki gibi olmalı (uzantı: m4a, mp3, ogg, opus, wav). Tanınmayan, eksik ve fazla dosyalar raporlanır.
//   - ffmpeg kuruluysa her kayıt Opus'a (mono, 40 kbps) çevrilir, baştaki/sondaki sessizlik kırpılır, ses seviyesi eşitlenir.
//     ffmpeg yoksa dosyalar olduğu gibi kopyalanır (tarayıcılar m4a/mp3/ogg çalabilir; wav büyük olduğu için uyarılır).
//   - Çıktı: index.json { ver, okuyan, lisans, files: { anahtar: "f/<ad>.<özet>.<uzantı>" } } ve f/ klasörü.
//     Çıktı klasörü sunucuya (ör. mihenklabs.github.io/tilmiz-tecvid-ses/) kopyalanır ve app.config.json sesUrl o adrese ayarlanır.
//     Yayınlama ayrı adımdır; imzalı izin olmadan yapılmaz.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { recordingList } from "./ses-liste.mjs";
import { FILTRE } from "./ses-filtre.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXT = new Set([".m4a", ".mp3", ".ogg", ".opus", ".wav", ".aac", ".webm"]);
const { rows, harf } = recordingList();
// Dosya adı → uygulamadaki ses anahtarı
const ROWKEY = new Map(rows.filter(r => r.k).map(r => [r.f, r.k]));
export function keyOf(base) {
  let m;
  if (ROWKEY.has(base)) return ROWKEY.get(base);
  if (base === "besmele") return "besmele";
  if ((m = base.match(/^ayet_(\d{3})_(\d{3})$/))) return `ayet:${+m[1]}:${+m[2]}`;
  if ((m = base.match(/^okunus_(\d{3})_yanlis$/))) return `okunusY:${+m[1]}`;
  if ((m = base.match(/^okunus_(\d{3})$/))) return `okunus:${+m[1]}`;
  if ((m = base.match(/^harf_(\d{3})$/)) && harf[+m[1] - 1]) return `harf:${harf[+m[1] - 1][0]}`;
  return null;
}
const hasFfmpeg = () => { try { return spawnSync(process.env.FFMPEG || "ffmpeg", ["-version"], { stdio: "ignore" }).status === 0; } catch (e) { return false; } };

// Kaynak bilgisinden (tools/ses-commons.mjs → kaynak.json) atıf ve lisans dosyası
function lisansMd(kaynak, okuyan) {
  const rows = Object.entries(kaynak).sort((a, b) => +a[0] - +b[0]);
  return `# Ses paketi: kaynak ve lisans

Okuyan: ${okuyan || "—"}. Kayıtlar Wikimedia Commons'tan alındı (yükleyen ve yazar: ${[...new Set(rows.map(r => r[1].yukleyen))].join(", ")}).
` +
    `Sure kayıtları ayetlere bölündü, sessizlikleri kırpıldı, ses seviyesi eşitlendi ve Opus biçimine çevrildi; okuyuş değiştirilmedi.
` +
    `Her ayet dosyası, alındığı sure kaydının lisansını taşır: CC0 1.0 (kamuya adanmış) ya da CC BY-SA 4.0 (atıf, aynı lisansla paylaşım).

` +
    `| Sure | Lisans | Kaynak |
|---|---|---|
` + rows.map(([s, k]) => `| ${s} | ${k.lisans} | ${k.sayfa} |`).join("\n") + "\n";
}
// atempo: klasör adına göre perdeyi koruyarak yavaşlatma, ör. { el: 0.85 } (ElevenLabs sesleri normal hızda üretilir, Tilmiz ailesinde %85 çalınır)
export function buildPack(inDir, outDir, { okuyan = "", lisans = "", ffmpeg = hasFfmpeg(), kaynak = null, atempo = {} } = {}) {
  const want = new Map(rows.map(r => [r.f, r])), report = { tamam: [], tanınmayan: [], tekrar: [], uyari: [], eksik: {} };
  // Birden çok klasör virgülle verilebilir (ör. ayet kayıtları, kesilmiş kelimeler, Elifbâ kayıtları)
  const files = String(inDir).split(",").flatMap(d => fs.readdirSync(d).map(f => path.join(d, f))).filter(f => EXT.has(path.extname(f).toLowerCase())).sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
  const seen = new Map();
  for (const f of files) {
    const base = path.basename(f, path.extname(f)).trim().toLowerCase();
    if (!want.has(base) || !keyOf(base)) { report.tanınmayan.push(path.basename(f)); continue; }
    if (seen.has(base)) { report.tekrar.push(path.basename(f)); continue; }
    seen.set(base, f);
  }
  // Klasörün kendisi silinmez, yalnızca içi boşaltılır: çıktı klasörü bir bağlantı (junction) olabilir (20 Ara: silinince gerçek klasöre dönmüştü)
  fs.mkdirSync(outDir, { recursive: true });
  for (const e of fs.readdirSync(outDir)) fs.rmSync(path.join(outDir, e), { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, "f"), { recursive: true });
  const index = {};
  for (const [base, f] of seen) {
    const src = f;
    let ext = path.extname(f).toLowerCase(), data;
    if (ffmpeg) {
      const tmp = path.join(outDir, "f", base + ".tmp.opus");
      const r = spawnSync(process.env.FFMPEG || "ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-ac", "1", "-af", (atempo[path.basename(path.dirname(src))] ? `atempo=${atempo[path.basename(path.dirname(src))]},` : "") + FILTRE, "-c:a", "libopus", "-b:a", "40k", tmp]);
      if (r.status !== 0) { report.uyari.push(`${f}: dönüştürülemedi (${String(r.stderr).trim().slice(0, 120)})`); continue; }
      data = fs.readFileSync(tmp); fs.rmSync(tmp); ext = ".opus";
    } else {
      data = fs.readFileSync(src);
      if (ext === ".wav") report.uyari.push(`${f}: wav büyük (${Math.round(data.length / 1024)} KB); ffmpeg kurulursa küçültülür.`);
    }
    const name = `f/${base}.${crypto.createHash("sha256").update(data).digest("hex").slice(0, 8)}${ext}`;
    fs.writeFileSync(path.join(outDir, name), data);
    index[keyOf(base)] = name;
    report.tamam.push(base);
  }
  for (const r of rows) if (!seen.has(r.f)) (report.eksik[r.p] = report.eksik[r.p] || []).push(r.f);
  const ver = crypto.createHash("sha256").update(JSON.stringify(index)).digest("hex").slice(0, 10);
  fs.writeFileSync(path.join(outDir, "index.json"), JSON.stringify({ ver, okuyan, lisans, bytes: Object.values(index).reduce((a, f) => a + fs.statSync(path.join(outDir, f)).size, 0), files: index }, null, 1) + "\n");
  if (kaynak) fs.writeFileSync(path.join(outDir, "LISANS.md"), lisansMd(kaynak, okuyan));
  return { ver, report, count: Object.keys(index).length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = {}, pos = [];
  for (let i = 0; i < args.length; i++) { if (args[i] === "--okuyan") opt.okuyan = args[++i]; else if (args[i] === "--lisans") opt.lisans = args[++i]; else if (args[i] === "--kaynak") opt.kaynak = JSON.parse(fs.readFileSync(args[++i], "utf8")); else if (args[i] === "--atempo") { const [d, t] = args[++i].split("="); (opt.atempo = opt.atempo || {})[d] = +t; } else pos.push(args[i]); }
  if (!pos[0]) { console.error("Kullanım: node tools/ses-paketi.mjs <kayıt-klasörü> [çıktı=dist/ses] [--okuyan \"Ad\"] [--lisans \"CC BY 4.0\"]"); process.exit(1); }
  const out = path.resolve(pos[1] || path.join(root, "dist/ses"));
  const ff = hasFfmpeg();
  console.log(ff ? "ffmpeg bulundu: kayıtlar Opus'a çevrilecek." : "ffmpeg yok: kayıtlar olduğu gibi kopyalanacak.");
  const { ver, report, count } = buildPack(pos[0].split(",").map(d => path.resolve(d)).join(","), out, Object.assign(opt, { ffmpeg: ff }));
  console.log(`Paket: ${out} · sürüm ${ver} · ${count} kayıt`);
  for (const p of [1, 2, 3, 4, 5, 6]) if (report.eksik[p]) console.log(`Eksik (öncelik ${p}): ${report.eksik[p].length}${report.eksik[p].length <= 12 ? " → " + report.eksik[p].join(", ") : ""}`);
  if (report.tanınmayan.length) console.log("Adı tanınmayan dosyalar:", report.tanınmayan.join(", "));
  if (report.tekrar.length) console.log("Aynı adla birden çok dosya (ilki alındı):", report.tekrar.join(", "));
  for (const u of report.uyari) console.log("Uyarı:", u);
}
