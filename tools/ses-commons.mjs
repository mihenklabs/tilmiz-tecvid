// Wikimedia Commons'taki Aaqib Azeez mürettel kıraatlerini (CC0 / CC BY-SA 4.0) indirir ve kaynak bilgisini kaydeder.
// Kullanım: node tools/ses-commons.mjs <hedef-klasör>   (ör. D:/Tilmiz/tilmiz-tecvid-ses-ham/commons)
// Kaynak: https://commons.wikimedia.org/wiki/Category:Recitations_of_the_Qur%27an_by_Aaqib_Azeez (yükleyen: Atcovi, "Own work").
// Her dosyanın lisansı Commons API'sinden okunur ve kaynak.json'a yazılır (atıf ve BY-SA yükümlülükleri için).
import fs from "node:fs";
import path from "node:path";

const UA = { "User-Agent": "TilmizTecvid/0.2 (https://github.com/mihenklabs/tilmiz-tecvid; open-source educational app)" };
const API = "https://commons.wikimedia.org/w/api.php";
const SURAS = [1, ...Array.from({ length: 37 }, (_, i) => 78 + i)];
const out = path.resolve(process.argv[2] || "commons");
fs.mkdirSync(out, { recursive: true });
const get = async u => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(r.status + " " + u); return r; };

const cat = (await (await get(`${API}?action=query&list=categorymembers&cmtitle=${encodeURIComponent("Category:Recitations of the Qur'an by Aaqib Azeez")}&cmlimit=500&cmtype=file&format=json`)).json()).query.categorymembers.map(m => m.title);
const pick = {};
for (const s of SURAS) { const c = cat.filter(t => t.startsWith(`File:Chapter ${s},`) && /Murattal/.test(t)); pick[s] = c.find(t => /v2/.test(t)) || c[0] || null; }
const titles = Object.values(pick).filter(Boolean), meta = {};
for (let i = 0; i < titles.length; i += 40) {
  const j = await (await get(`${API}?action=query&prop=imageinfo&iiprop=size|url|sha1|extmetadata&format=json&titles=${encodeURIComponent(titles.slice(i, i + 40).join("|"))}`)).json();
  for (const p of Object.values(j.query.pages)) { const ii = p.imageinfo[0], m = ii.extmetadata; meta[p.title] = { url: ii.url, page: ii.descriptionurl, size: ii.size, sha1: ii.sha1, lisans: (m.LicenseShortName || {}).value, lisansUrl: (m.LicenseUrl || {}).value || "", yazar: ((m.Artist || {}).value || "").replace(/<[^>]*>/g, "").trim() }; }
}
const kaynak = {};
for (const s of SURAS) {
  const t = pick[s]; if (!t) { console.log(s, "Commons'ta yok"); continue; }
  const m = meta[t], f = path.join(out, String(s).padStart(3, "0") + ".mp3");
  if (!fs.existsSync(f) || fs.statSync(f).size !== m.size) {
    const buf = Buffer.from(await (await get(m.url)).arrayBuffer());
    fs.writeFileSync(f, buf);
  }
  kaynak[s] = { baslik: t.slice(5), kari: "Aaqib Azeez", yukleyen: m.yazar, lisans: m.lisans, lisansUrl: m.lisansUrl, sayfa: m.page, sha1: m.sha1 };
  console.log(s, m.lisans, (m.size / 1e6).toFixed(1) + " MB");
}
fs.writeFileSync(path.join(out, "kaynak.json"), JSON.stringify(kaynak, null, 1) + "\n");
console.log("bitti:", Object.keys(kaynak).length, "dosya →", out);
