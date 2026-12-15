// Wikimedia Commons'taki Aaqib Azeez mürettel kıraatlerini (CC0 / CC BY-SA 4.0) indirir ve kaynak bilgisini kaydeder.
// Kullanım: node tools/ses-commons.mjs <hedef-klasör> [--all | sure,sure,...]   (ör. D:/Tilmiz/tilmiz-tecvid-ses-ham/commons)
// Varsayılan Fâtiha + Amme; --all 114 surenin hepsi (yaklaşık 6 GB, yalnızca yerelde tutulur, uygulamaya girmez).
// Kaynak: https://commons.wikimedia.org/wiki/Category:Recitations_of_the_Qur%27an_by_Aaqib_Azeez (yükleyen: Atcovi, "Own work").
// Her dosyanın lisansı Commons API'sinden okunur ve kaynak.json'a yazılır (atıf ve BY-SA yükümlülükleri için).
import fs from "node:fs";
import path from "node:path";

const UA = { "User-Agent": "TilmizTecvid/0.2 (https://github.com/mihenklabs/tilmiz-tecvid; open-source educational app)" };
const API = "https://commons.wikimedia.org/w/api.php";
const arg = process.argv[3] || "";
const SURAS = arg === "--all" ? Array.from({ length: 114 }, (_, i) => i + 1) : arg ? arg.split(",").map(Number) : [1, ...Array.from({ length: 37 }, (_, i) => 78 + i)];
const out = path.resolve(process.argv[2] || "commons");
fs.mkdirSync(out, { recursive: true });
const get = async u => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(r.status + " " + u); return r; };

// Kategori bazı dosyaları içermiyor (ör. Fecr); yükleyenin (Atcovi) bütün yüklemeleri de taranır
const cat = [];
for (let c = ""; ;) { const j = await (await get(`${API}?action=query&list=categorymembers&cmtitle=${encodeURIComponent("Category:Recitations of the Qur'an by Aaqib Azeez")}&cmlimit=500&cmtype=file&format=json${c}`)).json(); cat.push(...j.query.categorymembers.map(m => m.title)); if (!j.continue) break; c = "&cmcontinue=" + encodeURIComponent(j.continue.cmcontinue); }
for (let c = ""; ;) { const j = await (await get(`${API}?action=query&list=allimages&aiuser=Atcovi&aisort=timestamp&ailimit=500&format=json${c}`)).json(); cat.push(...j.query.allimages.map(m => m.title)); if (!j.continue) break; c = "&aicontinue=" + encodeURIComponent(j.continue.aicontinue); }
const pick = {};
for (const s of SURAS) { const c = [...new Set(cat)].filter(t => new RegExp(`^File:Chapter ${s}[,.] `).test(t) && /Murattal/.test(t)); pick[s] = c.find(t => /v2/.test(t)) || c[0] || null; }
const titles = Object.values(pick).filter(Boolean), meta = {};
for (let i = 0; i < titles.length; i += 40) {
  const j = await (await get(`${API}?action=query&prop=imageinfo&iiprop=size|url|sha1|mime|extmetadata&format=json&titles=${encodeURIComponent(titles.slice(i, i + 40).join("|"))}`)).json();
  for (const p of Object.values(j.query.pages)) { const ii = p.imageinfo[0], m = ii.extmetadata; meta[p.title] = { mime: ii.mime, url: ii.url, page: ii.descriptionurl, size: ii.size, sha1: ii.sha1, lisans: (m.LicenseShortName || {}).value, lisansUrl: (m.LicenseUrl || {}).value || "", yazar: ((m.Artist || {}).value || "").replace(/<[^>]*>/g, "").trim() }; }
}
const kaynak = {};
for (const s of SURAS) {
  const t = pick[s]; if (!t) { console.log(s, "Commons'ta yok"); continue; }
  const m = meta[t]; if (!m) { console.log(s, "bilgi alınamadı"); continue; }
  const f = path.join(out, String(s).padStart(3, "0") + (/wav/.test(m.mime) ? ".wav" : ".mp3"));
  if (!fs.existsSync(f) || fs.statSync(f).size !== m.size) {
    // Akış olarak diske yaz (bazı kayıtlar 1–2 GB WAV): önce .part, bitince adını değiştir
    const { Readable } = await import("node:stream"), { pipeline } = await import("node:stream/promises");
    await pipeline(Readable.fromWeb((await get(m.url)).body), fs.createWriteStream(f + ".part"));
    fs.renameSync(f + ".part", f);
  }
  kaynak[s] = { baslik: t.slice(5), kari: "Aaqib Azeez", yukleyen: m.yazar, lisans: m.lisans, lisansUrl: m.lisansUrl, sayfa: m.page, sha1: m.sha1 };
  console.log(s, m.lisans, (m.size / 1e6).toFixed(1) + " MB");
}
const kf = path.join(out, "kaynak.json"), eski = fs.existsSync(kf) ? JSON.parse(fs.readFileSync(kf, "utf8")) : {};
fs.writeFileSync(kf, JSON.stringify(Object.assign(eski, kaynak), null, 1) + "\n");
console.log("bitti:", Object.keys(kaynak).length, "dosya →", out);
