// Hoca kontrol listesini üretir: docs/hoca-kontrol.md
// 1) Çözümleyicinin bilerek işaretlemediği yerler (src/tecvid.js analyze().unsure)
// 2) Ayet içindeki durak işaretleri: burada durulursa son harfin okunuşu değişir (uygulama ayet içinde durulmadığını varsayar)
// 3) Elle yazılan Latin harfli okunuşlar (data/okunus.json)
// 4) Ses bölmesinde belirsiz kalan yerler (verilirse bolme-raporu.json; tools/ses-bol.mjs üretir)
// Kullanım: node tools/hoca-kontrol.mjs [bolme-raporu.json]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const Q = read("data/quran.json"), OKN = read("data/okunus.json"), ORN = read("data/ornekler.json");
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, "src/tecvid.js"), "utf8") + ";this.TJ=TJ", ctx);
const TJ = ctx.TJ; TJ.setBasmala(Q.s[1][0]);
const MARK = { "ۖ": "sılî (geçmek evlâ)", "ۗ": "kılî (durmak evlâ)", "ۚ": "câiz", "ۘ": "lâzım", "ۙ": "lâ", "ۛ": "muânaka", "ۜ": "sekte" };

export function collect() {
  const unsure = [], marks = [];
  for (const s of Object.keys(Q.s).map(Number).sort((a, b) => a - b)) Q.s[s].forEach((t, k) => {
    const ref = `${Q.names[s]} ${k + 1}`, an = TJ.analyze(TJ.splitBasmala(s, k + 1, t).t);
    for (const u of an.unsure) unsure.push({ ref, kelime: an.words[u.p[0]].t, neden: u.why });
    an.words.forEach((w, wi) => { if (wi < an.words.length - 1) for (const m of w.mk) for (const ch of m) if (MARK[ch] && ch !== "ۜ") marks.push({ ref, kelime: w.t, isaret: ch, ad: MARK[ch] }); });
  });
  return { unsure, marks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { unsure, marks } = collect();
  const rp = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : null;
  let md = `# Hoca kontrol listesi

\`node tools/hoca-kontrol.mjs [bolme-raporu.json]\` üretir; elle düzenleme. Uygulamanın otomatik bulduğu ya da elle yazılan ama bir hocanın gözden geçirmesi
iyi olacak yerler. Uygulama Hafs rivayetine göre, ayet içinde durmadan okunduğunu ve ayet sonlarında durulduğunu varsayar.
Elle seçilen ${ORN.length} örnek (data/ornekler.json) ve Amme cüzünün bütün renkleri geliştirici tarafından kural kural gözden geçirildi; yine de bir
hocanın Fâtiha ve birkaç sureyi “Renkli okuma”da dinleyerek bakması önerilir.

## 1. Uygulamanın bilerek işaretlemediği yerler (${unsure.length})
Bu yerlerde renk ve soru yok. Hocanın kararıyla kural eklenebilir.

| Ayet | Kelime | Neden |
|---|---|---|
${unsure.map(u => `| ${u.ref} | ${u.kelime} | ${u.neden} |`).join("\n")}

## 2. Ayet içindeki durak işaretleri (${marks.length})
Uygulama bu işaretlerde durulmadığını varsayar. Burada durulursa son harf sakin okunur (kalkale-i kübrâ, medd-i ârız vb. ortaya çıkabilir)
ve sonraki kelimeyle kurulan nûn/mîm kuralları geçerli olmaz. Hâfız kaydında okuyucu bazılarında duruyor.

| Ayet | Kelime | İşaret |
|---|---|---|
${marks.map(m => `| ${m.ref} | ${m.kelime} | ${m.isaret} ${m.ad} |`).join("\n")}

## 3. Elle yazılan okunuşlar (${OKN.length})
“Nasıl okunur?” sorularının Latin harfli doğru ve yanlış seçenekleri (data/okunus.json). Türkçe harflerle tecvidin tamamı gösterilemez
(ör. ihfâ, med süresi); bu yüzden yalnızca yazıyla ayırt edilebilen hatalar seçildi.

| Ders | Metin | Doğru | Yanlış seçenekler |
|---|---|---|---|
${OKN.map(o => `| ${o.d} | ${o.q.replace(/^\[\[[\d:]+\|(.+)\]\]$/, "$1")}${o.s ? ` (${o.s})` : ""} | ${o.r} | ${o.o.join(" · ")} |`).join("\n")}
`;
  if (rp) {
    const amb = rp.filter(r => r.ok && !r.net), ist = rp.filter(r => r.istiaze);
    md += `
## 4. Ses: ayetlere bölme (otomatik)
Sure kayıtları sessizliklerden ve metin uzunluğundan otomatik bölündü. Kayıt başında euzü besmele bulunan sureler: ${ist.map(r => Q.names[r.s]).join(", ") || "yok"}.
Aşağıdaki surelerde seçilmeyen bazı duraklamalar seçilenlerden uzun; çoğu durak işaretli uzun ayetlerin içindeki nefes duraklaması. Kulakla bakılması önerilen yerler:

| Sure | Ayet içindeki uzun duraklama | Kesim kontrolü |
|---|---|---|
${amb.map(r => `| ${Q.names[r.s]} | ${(r.atlanan || []).map(a => `${a.birim.replace(/^ayet_\d+_0*/, "")}. ayette ${a.d} sn`).join(", ") || "—"} | seçilen en kısa kesim ${r.secilenMin} sn |`).join("\n")}
| Fâtiha, A‘lâ | — | başlarındaki istiâze doğru ayrıldı mı (1. ayet besmeleyle mi başlıyor?) |
`;
  }
  fs.writeFileSync(path.join(root, "docs/hoca-kontrol.md"), md);
  console.log(`docs/hoca-kontrol.md: ${unsure.length} belirsiz yer, ${marks.length} durak işareti, ${OKN.length} okunuş${rp ? ", ses bölme raporu" : ""}`);
}
