// Tanzil Uthmani metninden (kaynak/tanzil-uthmani-1.1.txt) uygulamanın kullandığı sureleri ve tek ayetleri
// data/quran.json'a DEĞİŞTİRMEDEN kopyalar. Tanzil koşulu: metin değiştirilmez, kaynak belirtilir, tanzil.net'e bağlantı verilir,
// telif bloğu metni içeren dosyalarda korunur (bkz. data/LICENSE-quran.md).
// Kaynak dosya: https://tanzil.net/download/ → Quran type: Uthmani, Pause marks ve Sajdah işaretleri açık, Tatweel açık, Text (sura|aya|text).
// Kullanım: node tools/quran-import.mjs [tanzil-dosyası]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcFile = process.argv[2] || path.join(root, "kaynak/tanzil-uthmani-1.1.txt");
const raw = fs.readFileSync(srcFile, "utf8");
const lines = raw.split(/\r?\n/);
const notice = lines.filter(l => l.startsWith("#")).map(l => l.replace(/^#\s?/, "")).join("\n").trim();
const ver = (notice.match(/Tanzil Quran Text \(([^)]+)\)/) || [])[1];
if (ver !== "Uthmani, Version 1.1") throw new Error("Beklenmeyen Tanzil sürümü: " + ver);
const A = {};
for (const l of lines) { const m = l.match(/^(\d+)\|(\d+)\|(.*)$/); if (m) (A[m[1]] = A[m[1]] || [])[+m[2] - 1] = m[3]; }

// Bütün olarak alınan sureler: Fâtiha ve Amme cüzü (78–114)
const FULL = [1, ...Array.from({ length: 37 }, (_, i) => 78 + i)];
// Ders örnekleri için tek ayetler (sure:ayet)
const EXTRA = ["2:1", "2:2", "2:21", "2:60", "2:256", "3:69", "4:64", "4:86", "4:158", "6:7", "7:176", "11:42", "18:1", "23:93", "36:52", "75:27", "77:20", "83:14", "15:60", "37:138", "54:6"];  // son üçü: durak işareti örnekleri (ۙ ۗ ۘ)
const NAMES = { 1: "Fâtiha", 2: "Bakara", 3: "Âl-i İmrân", 4: "Nisâ", 6: "En‘âm", 7: "A‘râf", 11: "Hûd", 15: "Hicr", 18: "Kehf", 23: "Mü’minûn", 36: "Yâsîn", 37: "Sâffât", 54: "Kamer", 75: "Kıyâme", 77: "Mürselât",
  78: "Nebe’", 79: "Nâziât", 80: "Abese", 81: "Tekvîr", 82: "İnfitâr", 83: "Mutaffifîn", 84: "İnşikâk", 85: "Bürûc", 86: "Târık", 87: "A‘lâ", 88: "Gâşiye", 89: "Fecr", 90: "Beled",
  91: "Şems", 92: "Leyl", 93: "Duhâ", 94: "İnşirâh", 95: "Tîn", 96: "Alak", 97: "Kadir", 98: "Beyyine", 99: "Zilzâl", 100: "Âdiyât", 101: "Kâria", 102: "Tekâsür", 103: "Asr",
  104: "Hümeze", 105: "Fîl", 106: "Kureyş", 107: "Mâûn", 108: "Kevser", 109: "Kâfirûn", 110: "Nasr", 111: "Tebbet", 112: "İhlâs", 113: "Felak", 114: "Nâs" };

const out = [];
out.push("{");
out.push(`  "src":${JSON.stringify({ name: "Tanzil Project", ver: "Tanzil Quran Text (" + ver + ")", url: "https://tanzil.net", license: "Creative Commons Attribution 3.0; metin değiştirilmeden kullanılır", notice })},`);
out.push(`  "names":${JSON.stringify(NAMES)},`);
out.push(`  "s":{`);
out.push(FULL.map(s => `    "${s}":[\n${A[s].map(a => "      " + JSON.stringify(a)).join(",\n")}\n    ]`).join(",\n"));
out.push("  },");
out.push(`  "x":{`);
out.push(EXTRA.map(r => { const [s, a] = r.split(":"); const t = A[s][+a - 1]; if (!t) throw new Error("yok: " + r); return `    "${r}":${JSON.stringify(t)}`; }).join(",\n"));
out.push("  }");
out.push("}");
fs.writeFileSync(path.join(root, "data/quran.json"), out.join("\n") + "\n");
console.log("data/quran.json:", FULL.length, "sure,", EXTRA.length, "tek ayet");
