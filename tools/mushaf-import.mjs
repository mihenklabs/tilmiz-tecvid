// Mushaf sekmesinin verisi: Tanzil Uthmani 1.1 metninin tamamı (değiştirilmeden) + Tanzil sayfa/cüz/hizb bilgisi → data/mushaf.json
// Girdi (git dışı): kaynak/tanzil-uthmani-1.1.txt, kaynak/tanzil-meta/quran-data.xml (tanzil.net, CC BY 3.0)
// Kullanım: node tools/mushaf-import.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lines = fs.readFileSync(path.join(root, "kaynak/tanzil-uthmani-1.1.txt"), "utf8").split("\n").map(l => l.replace(/\r$/, "")).filter(l => /^\d+\|\d+\|/.test(l));
if (lines.length !== 6236) throw new Error("ayet sayısı " + lines.length);
const text = lines.map(l => l.split("|").slice(2).join("|"));
const xml = fs.readFileSync(path.join(root, "kaynak/tanzil-meta/quran-data.xml"), "utf8");
const attrs = s => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
const tags = t => [...xml.matchAll(new RegExp(`<${t} ([^>]*)/>`, "g"))].map(m => attrs(m[1]));
const suras = tags("sura").map(a => [a.name, +a.ayas, +a.start]);
const start = (s, a) => suras[s - 1][2] + a - 1; // düz ayet dizini
const page = tags("page").map(a => start(+a.sura, +a.aya));
const juz = tags("juz").map(a => start(+a.sura, +a.aya));
const hizbQ = tags("quarter").map(a => start(+a.sura, +a.aya));
const sajda = tags("sajda").map(a => start(+a.sura, +a.aya));
if (page.length !== 604 || juz.length !== 30 || hizbQ.length !== 240) throw new Error("üstveri eksik");
const Q = JSON.parse(fs.readFileSync(path.join(root, "data/quran.json"), "utf8"));
const TR = ["Fâtiha", "Bakara", "Âl-i İmrân", "Nisâ", "Mâide", "En‘âm", "A‘râf", "Enfâl", "Tevbe", "Yûnus", "Hûd", "Yûsuf", "Ra‘d", "İbrâhîm", "Hicr", "Nahl", "İsrâ", "Kehf", "Meryem", "Tâhâ", "Enbiyâ", "Hac", "Mü’minûn", "Nûr", "Furkân", "Şuarâ", "Neml", "Kasas", "Ankebût", "Rûm", "Lokmân", "Secde", "Ahzâb", "Sebe’", "Fâtır", "Yâsîn", "Sâffât", "Sâd", "Zümer", "Mü’min", "Fussilet", "Şûrâ", "Zuhruf", "Duhân", "Câsiye", "Ahkâf", "Muhammed", "Fetih", "Hucurât", "Kâf", "Zâriyât", "Tûr", "Necm", "Kamer", "Rahmân", "Vâkıa", "Hadîd", "Mücâdele", "Haşr", "Mümtehine", "Saf", "Cuma", "Münâfikûn", "Teğâbün", "Talâk", "Tahrîm", "Mülk", "Kalem", "Hâkka", "Meâric", "Nûh", "Cin", "Müzzemmil", "Müddessir", "Kıyâme", "İnsân", "Mürselât", "Nebe’", "Nâziât", "Abese", "Tekvîr", "İnfitâr", "Mutaffifîn", "İnşikâk", "Burûc", "Târık", "A‘lâ", "Ğâşiye", "Fecr", "Beled", "Şems", "Leyl", "Duhâ", "İnşirâh", "Tîn", "Alak", "Kadr", "Beyyine", "Zilzâl", "Âdiyât", "Kâria", "Tekâsür", "Asr", "Hümeze", "Fîl", "Kureyş", "Mâûn", "Kevser", "Kâfirûn", "Nasr", "Tebbet", "İhlâs", "Felak", "Nâs"];
const names = TR.map((t, i) => Q.names[i + 1] || t); // uygulamadaki yazımla aynı
const out = { src: { text: "Tanzil Quran Text (Uthmani, Version 1.1), tanzil.net", meta: "Tanzil Quran Metadata 1.0, tanzil.net (CC BY 3.0)", notice: Q.src.notice }, names, suras, text, page, juz, hizbQ, sajda };
fs.writeFileSync(path.join(root, "data/mushaf.json"), JSON.stringify(out));
console.log("data/mushaf.json:", text.length, "ayet,", page.length, "sayfa,", (fs.statSync(path.join(root, "data/mushaf.json")).size / 1e6).toFixed(2), "MB");
