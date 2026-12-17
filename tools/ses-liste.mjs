// Hâfız kaydı için dosya listesini üretir: docs/ses-kaydi/liste.csv (Excel/Sheets'te açılır) ve liste.md (yazdırılabilir).
// Her satır: öncelik, dosya adı, ne okunacağı (Arapça, Tanzil metninden), nasıl okunacağı.
// Uygulamadaki ses anahtarları (src/ses.js) dosya adından türetilir: tools/ses-paketi.mjs'deki keyOf ile aynı kural.
// Kullanım: node tools/ses-liste.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { wordList, fileOf } from "./ses-kelime.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const Q = read("data/quran.json"), OKN = read("data/okunus.json"), ELF = read("data/elifba.json");
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, "src/tecvid.js"), "utf8") + ";this.TJ=TJ", ctx);
const TJ = ctx.TJ; TJ.setBasmala(Q.s[1][0]);
const p3 = n => String(n).padStart(3, "0");
const N = s => s.normalize("NFD");
function quote(ref, words) {
  const [s, a] = ref.split(":").map(Number), t = (Q.s[s] && Q.s[s][a - 1]) || Q.x[ref], toks = TJ.splitBasmala(s, a, t).t.split(" "), want = words.split(" ").map(N);
  for (let i = 0; i + want.length <= toks.length; i++) if (want.every((w, j) => N(toks[i + j]) === w)) return toks.slice(i, i + want.length).join(" ");
  throw new Error("alıntı bulunamadı: " + ref + " " + words);
}
// Harf sesleri: üstünlü hemzeden sonra sakin harf (أَبْ) — mahreci duyurmanın alışılmış yolu
const HARF = [["ء", "أَءْ"], ["ب", "أَبْ"], ["ت", "أَتْ"], ["ث", "أَثْ"], ["ج", "أَجْ"], ["ح", "أَحْ"], ["خ", "أَخْ"], ["د", "أَدْ"], ["ذ", "أَذْ"], ["ر", "أَرْ"], ["ز", "أَزْ"], ["س", "أَسْ"], ["ش", "أَشْ"], ["ص", "أَصْ"],
  ["ض", "أَضْ"], ["ط", "أَطْ"], ["ظ", "أَظْ"], ["ع", "أَعْ"], ["غ", "أَغْ"], ["ف", "أَفْ"], ["ق", "أَقْ"], ["ك", "أَكْ"], ["ل", "أَلْ"], ["م", "أَمْ"], ["ن", "أَنْ"], ["ه", "أَهْ"], ["و", "أَوْ"], ["ي", "أَيْ"]];

export function recordingList() {
  const rows = [];
  rows.push({ p: 1, f: "besmele", ar: Q.s[1][0], how: "Besmele, tek başına; sonunda dur." });
  const suras = [1, ...Array.from({ length: 37 }, (_, i) => 114 - i)]; // Fâtiha, sonra kısa surelerden uzuna (Nâs → Nebe’)
  for (const s of suras) Q.s[s].forEach((t, k) => {
    const A = TJ.splitBasmala(s, k + 1, t);
    rows.push({ p: s === 1 || s >= 93 ? 1 : 2, f: `ayet_${p3(s)}_${p3(k + 1)}`, ar: A.t, how: `${Q.names[s]} ${k + 1}${A.b ? " (besmelesiz; besmele ayrı dosyada)" : ""}${s === 1 && k === 0 ? " (Fâtiha’da besmele 1. ayettir; “besmele” dosyasıyla aynı kayıt olabilir)" : ""}. Ayet sonunda dur.` });
  });
  // Alıştırmalarda kullanılan, Fâtiha ve Amme dışındaki tek ayetler (quran.json x)
  for (const ref of Object.keys(Q.x)) { const [s, k] = ref.split(":").map(Number); if (Q.s[s]) continue; const A = TJ.splitBasmala(s, k, Q.x[ref]);
    rows.push({ p: 2, f: `ayet_${p3(s)}_${p3(k)}`, ar: A.t, how: `${Q.names[s] || "Sure " + s} ${k} (alıştırma örneği)${A.b ? " (besmelesiz)" : ""}` }); }
  OKN.forEach((o, i) => {
    const m = o.q.match(/^\[\[([\d:]+)\|(.+)\]\]$/), ar = quote(m[1], m[2]);
    rows.push({ p: 3, f: `okunus_${p3(i + 1)}`, ar, how: `${o.s || "Kelimeleri bağlayarak"}. Doğru okunuş: ${o.r}` });
  });
  HARF.forEach(([ch, form], i) => rows.push({ p: 3, f: `harf_${p3(i + 1)}`, ar: form, how: `${ch} harfi: üstünlü hemzeden sonra sakin olarak (mahreci duyulsun).` }));
  OKN.forEach((o, i) => {
    const m = o.q.match(/^\[\[([\d:]+)\|(.+)\]\]$/), ar = quote(m[1], m[2]);
    rows.push({ p: 4, f: `okunus_${p3(i + 1)}_yanlis`, ar, how: `BİLEREK YANLIŞ okunacak: “${o.o[0]}”. Uygulamada “yanlış okunuş” diye dinletilir, ayırt etme alıştırması için.` });
  });
  // Elifbâ (kullanıcının kendi kaydı): harf adları ve harekeli heceler. k: uygulamadaki ses anahtarı
  const p2 = n => String(n).padStart(2, "0");
  [...ELF.harfler.map(r => [r[0], r[1]]), ["ء", "Hemze"]].forEach(([ch, ad], i) => rows.push({ p: 5, f: `harfad_${p2(i + 1)}`, k: "harfad:" + ch, ar: ch, how: `Harfin adı: “${ad}”` }));
  ELF.harfler.forEach((r, i) => [["\u064E", "u", 2], ["\u0650", "e", 3], ["\u064F", "o", 4]].forEach(([mk, t, h]) => { const syl = (r[0] === "ا" ? (h === 3 ? "إ" : "أ") : r[0]) + mk; rows.push({ p: 5, f: `hece_${p2(i + 1)}_${t}`, k: "hece:" + syl, ar: syl, how: `“${r[h]}” (kısa, tek hece)` }); }));
  // Kelime sesleri: hâfız okuyuşundan kesilir (tools/ses-kelime.mjs); ders sorularında yalnızca o kelime çalar
  for (const x of wordList()) rows.push({ p: 6, f: fileOf(x), k: x.key, ar: x.t, how: `Hâfız kaydından kesilir (${x.ref})` });
  return { rows, harf: HARF };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { rows } = recordingList(), dir = path.join(root, "docs/ses-kaydi");
  fs.mkdirSync(dir, { recursive: true });
  const csv = s => `"${String(s).replace(/"/g, '""')}"`;
  fs.writeFileSync(path.join(dir, "liste.csv"), "﻿" + ["öncelik;dosya adı;okunacak metin;nasıl okunacak", ...rows.map(r => [r.p, r.f, csv(r.ar), csv(r.how)].join(";"))].join("\r\n") + "\r\n");
  const P = { 6: "Öncelik 6: Kelimeler — hâfız okuyuşundan otomatik kesilir, kaydetme", 5: "Öncelik 5: Elifbâ — harf adları ve heceler (kendi kaydın, tools/ses-kayit.mjs)", 1: "Öncelik 1: Besmele, Fâtiha ve Duhâ–Nâs (93–114)", 2: "Öncelik 2: Nebe’–Leyl (78–92)", 3: "Öncelik 3: Ders okunuşları ve harf sesleri", 4: "Öncelik 4 (isteğe bağlı): Bilerek yanlış okunuşlar" };
  let md = "# Kaydedilecek dosyalar\n\n`node tools/ses-liste.mjs` üretir; elle düzenleme. Dosya adını tam olarak böyle ver (uzantı m4a, mp3, ogg ya da wav olabilir).\n";
  for (const p of [1, 2, 3, 4, 5, 6]) { const rs = rows.filter(r => r.p === p); md += `\n## ${P[p]} (${rs.length} dosya)\n\n| Dosya | Okunacak | Not |\n|---|---|---|\n` + rs.map(r => `| ${r.f} | ${r.ar} | ${r.how} |`).join("\n") + "\n"; }
  fs.writeFileSync(path.join(dir, "liste.md"), md);
  console.log(rows.length, "dosya:", [1, 2, 3, 4, 5, 6].map(p => `öncelik ${p}: ${rows.filter(r => r.p === p).length}`).join(", "));
}
