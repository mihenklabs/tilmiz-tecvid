// Hocaya gönderilecek, yazdırılabilir tek dosyalık kontrol paketi: docs/hoca-paketi.html
// İçerik: okuma rehberi, 21 dersin anlatımı, kural özetleri ve elle seçilmiş örnekler, Latin harfli okunuşlar, sözlük,
// çözümleyicinin bilerek işaretlemediği yerler, ayet içi durak işaretleri, ses bölmesinde kulakla bakılacak yerler.
// Kullanım: node tools/hoca-paketi.mjs [bolme-raporu.json]   (yazı tipi gömülü; tarayıcıda açıp PDF olarak yazdırılabilir)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collect } from "./hoca-kontrol.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const Q = read("data/quran.json"), D = read("data/dersler.json"), K = read("data/kurallar.json"), ORN = read("data/ornekler.json"),
  OKN = read("data/okunus.json"), SZ = read("data/sozluk.json"), CFG = read("app.config.json"), PKG = read("package.json");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ref = r => { const [s, a] = r.split(":"); return `${Q.names[s]} ${a}`; };
// Ders metni: HTML'i koru (yalnızca <b>), [[s:a|kelime]] alıntılarını Arapça yazı + kaynakla göster
const rich = h => String(h).split(/(\[\[[^\]]+\]\])/).map(p => { const m = p.match(/^\[\[([\d:]+)\|(.+)\]\]$/); return m ? `<span class="ar">${esc(m[2])}</span><sup>${esc(ref(m[1]))}</sup>` : p; }).join("");
const arIn = s => esc(s).replace(/([؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿][؀-ۿݐ-ࣿﭐ-﷿ﹰ-﻿\s،]*)/g, m => m.trim() ? `<span class="ar">${m}</span>` : m);
const font = f => fs.readFileSync(path.join(root, "src/fonts", f)).toString("base64");
const rp = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2], "utf8")) : null;
const { unsure, marks } = collect();
const KUR = Object.fromEntries(K.map(k => [k.id, k]));
const box = `<span class="box"></span>`;

let h = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(CFG.name || "Tilmiz Tecvid")} – Hoca kontrol paketi</title>
<style>
@font-face{font-family:"Amiri Quran";src:url(data:font/woff2;base64,${font("amiri-quran-arabic-400-normal.woff2")}) format("woff2")}
@font-face{font-family:"Rubik";font-weight:400;src:url(data:font/woff2;base64,${font("rubik-latin-400-normal.woff2")}) format("woff2")}
@font-face{font-family:"Rubik";font-weight:400;unicode-range:U+0100-024F;src:url(data:font/woff2;base64,${font("rubik-latin-ext-400-normal.woff2")}) format("woff2")}
@font-face{font-family:"Rubik";font-weight:700;src:url(data:font/woff2;base64,${font("rubik-latin-700-normal.woff2")}) format("woff2")}
@font-face{font-family:"Rubik";font-weight:700;unicode-range:U+0100-024F;src:url(data:font/woff2;base64,${font("rubik-latin-ext-700-normal.woff2")}) format("woff2")}
body{font-family:Rubik,system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#1D2328;line-height:1.55;font-size:15px}
h1{color:#23415F;margin-bottom:4px}h2{color:#23415F;border-bottom:2px solid #23415F;padding-bottom:4px;margin-top:36px;break-after:avoid}
h3{margin:22px 0 6px;break-after:avoid}
.ar{font-family:"Amiri Quran","Amiri","Traditional Arabic",serif;font-size:1.45em;direction:rtl;unicode-bidi:isolate;line-height:1.9}
sup{color:#5E6870;font-size:.72em;margin-left:2px}
table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #DAD6CC;padding:4px 8px;vertical-align:top;text-align:left}th{background:#F1EFE9}
tr{break-inside:avoid}.les{border:1px solid #DAD6CC;border-radius:10px;padding:8px 14px;margin:10px 0;break-inside:avoid}
.les ol{padding-left:22px;margin:6px 0}.note{background:#FFF7E0;border-left:4px solid #B9800F;padding:8px 12px;margin:10px 0}
.box{display:inline-block;width:13px;height:13px;border:1.5px solid #5E6870;border-radius:3px;vertical-align:-2px;margin-right:4px}
.cmt{color:#5E6870;font-size:.85em;border-bottom:1px dotted #8A8F94;min-height:1.4em;margin-top:4px}
.muted{color:#5E6870}
.ex{display:inline-block;margin:0 14px 0 0;white-space:nowrap}
@media print{body{margin:0;font-size:12px}h2{break-before:page}h2.first{break-before:auto}a{color:inherit;text-decoration:none}}
</style></head><body>
<h1>Tilmiz Tecvid – hoca kontrol paketi</h1>
<p class="muted">Sürüm ${esc(PKG.version)} · Mihenk Labs · ${esc(CFG.contactEmail || "mihenklabs@gmail.com")} · Uygulama: https://mihenklabs.github.io/tilmiz-tecvid/</p>

<h2 class="first">Okuma rehberi</h2>
<p>Tilmiz Tecvid, Türkçe konuşan 7 yaş ve üzeri öğrencilere Kur’an’ı tecvidle okumayı öğreten ücretsiz ve reklamsız bir uygulamadır.
Kural adları ezberletilmez; amaç doğru okumaktır. Esas: <b>Hafs an Âsım</b> rivayeti, Medine mushafı yazımı (Tanzil metni, değiştirilmeden).
Uygulama ayet içinde durulmadan okunduğunu, ayet sonlarında durulduğunu varsayar.</p>
<p>Kapsam: Fâtiha ve Amme cüzü (78–114) ile derslerde örnek olarak kullanılan birkaç ayet. Renkli okuma ve sorular bir bilgisayar
programının (tecvid çözümleyici) bulduğu kurallara dayanır; Amme cüzünün bütün çıktısı ve aşağıdaki örneklerin tamamı geliştirici tarafından tek tek kontrol edildi.</p>
<div class="note"><b>Sizden ricamız</b> (öncelik sırasıyla):
<ol>
<li><b>Ders anlatımları</b> (bölüm 1): yanlış ya da eksik bir bilgi var mı? Çocuklar için anlaşılır mı?</li>
<li><b>Kural örnekleri</b> (bölüm 2): her kelime gösterilen kuralın doğru bir örneği mi?</li>
<li><b>Latin harfli okunuşlar</b> (bölüm 3): “doğru” sütunu uygun mu, “yanlış” seçenekler gerçekten yanlış mı?</li>
<li><b>Belirsiz yerler ve durak işaretleri</b> (bölüm 5–6): uygulamanın bilerek renklendirmediği yerler için kararınız.</li>
<li>Mümkünse uygulamada <b>Antrenman → Renkli okuma</b>’da Fâtiha ile birkaç sureyi hâfız okuyuşunu dinleyerek gözden geçirmeniz.</li>
</ol>
Doğru bulduğunuz satırı ${box} işaretleyebilir, düzeltmeyi altındaki boşluğa yazabilirsiniz. Yazdırıp elle işaretlemek ya da e-postayla not göndermek, ikisi de olur.</div>
<p class="muted">Bu paket kardeş uygulamalar Tilmiz (Arapça), Tilmiz Osmanlıca ve Namaz Takip’in kontrol paketleriyle birlikte gönderilmektedir.</p>
`;

// 1. Dersler
h += `<h2>1. Ders anlatımları (${D.dersler.length} ders)</h2>`;
for (const [g, gt] of D.gruplar) {
  h += `<h3>${esc(gt)}</h3>`;
  D.dersler.filter(d => d.g === g).forEach(d => {
    h += `<div class="les"><b>${box}${esc(d.t)}</b><ol>${d.adim.map(a => `<li>${rich(a)}</li>`).join("")}</ol><div class="cmt">Not:</div></div>`;
  });
}

// 2. Kurallar ve örnekler
h += `<h2>2. Kural özetleri ve örnekler (${K.length} kural, ${ORN.length} örnek)</h2>
<p class="muted">Örneklerin hepsi elle seçildi; sorularda “bu kelimede hangi harf uzatılır / genizden okunur” gibi sorulur. Kelime, Tanzil metninden olduğu gibi alınmıştır.</p>
<table><tr><th style="width:24%">Kural</th><th>Özet ve örnekler</th></tr>`;
for (const k of K) {
  const ex = ORN.filter(o => o[0] === k.id);
  h += `<tr><td>${box}<b>${esc(k.ad)}</b></td><td>${arIn(k.kisa)}<br>${ex.map(o => `<span class="ex"><span class="ar">${esc(o[2])}</span> <sup>${esc(ref(o[1]))}</sup></span>`).join("") || '<span class="muted">(örnek yok)</span>'}</td></tr>`;
}
h += `</table>`;

// 3. Okunuşlar
const LT = Object.fromEntries(D.dersler.map(d => [d.id, d.t]));
h += `<h2>3. Latin harfli okunuşlar (${OKN.length})</h2>
<p class="muted">“Nasıl okunur?” sorularında öğrenciye doğru okunuş ve tek bir tecvid hatasıyla ayrılan yanlış okunuşlar gösterilir. Türkçe harflerle
tecvidin tamamı gösterilemediği için (ihfâ, med süresi vb.) yalnızca yazıyla ayırt edilebilen hatalar seçildi.</p>
<table><tr><th>Ders</th><th>Metin</th><th>Doğru</th><th>Yanlış seçenekler</th><th>Açıklama</th></tr>
${OKN.map(o => { const m = o.q.match(/^\[\[([\d:]+)\|(.+)\]\]$/); return `<tr><td>${esc(LT[o.d] || o.d)}</td><td>${m ? `<span class="ar">${esc(m[2])}</span><sup>${esc(ref(m[1]))}</sup>` : arIn(o.q)}${o.s ? `<br><span class="muted">${esc(o.s)}</span>` : ""}</td><td>${box}${esc(o.r)}</td><td>${o.o.map(esc).join("<br>")}</td><td>${arIn(o.n || "")}</td></tr>`; }).join("\n")}</table>`;

// 4. Sözlük
h += `<h2>4. Tecvid sözlüğü (${SZ.length} terim)</h2><table><tr><th>Terim</th><th>Açıklama</th></tr>
${SZ.map(s => `<tr><td>${box}<b>${esc(s[0])}</b> <span class="ar">${esc(s[1])}</span></td><td>${rich(s[2])}${s[3] ? `<br><span class="muted">${rich(s[3])}</span>` : ""}</td></tr>`).join("\n")}</table>`;

// 5–6. Belirsiz yerler, durak işaretleri
h += `<h2>5. Uygulamanın bilerek işaretlemediği yerler (${unsure.length})</h2>
<p class="muted">Bu yerlerde renk ve soru yok; program emin olamadığı için boş bıraktı. Kararınızla kural eklenebilir.</p>
<table><tr><th>Ayet</th><th>Kelime</th><th>Neden</th><th>Karar</th></tr>
${unsure.map(u => `<tr><td>${esc(u.ref)}</td><td class="ar">${esc(u.kelime)}</td><td>${arIn(u.neden)}</td><td style="width:22%"></td></tr>`).join("\n")}</table>
<h2>6. Ayet içindeki durak işaretleri (${marks.length})</h2>
<p class="muted">Uygulama bu işaretlerde durulmadığını varsayar. Durulursa son harf sakin okunur (kalkale, medd-i ârız vb. ortaya çıkabilir) ve sonraki
kelimeyle kurulan nûn/mîm kuralları geçerli olmaz. Varsayım uygun mu, yoksa öğrenciye ayrıca durarak okunuş da gösterilmeli mi?</p>
<table><tr><th>Ayet</th><th>Kelime</th><th>İşaret</th><th>Not</th></tr>
${marks.map(m => `<tr><td>${esc(m.ref)}</td><td class="ar">${esc(m.kelime)}</td><td><span class="ar">${esc(m.isaret)}</span> ${esc(m.ad)}</td><td style="width:22%"></td></tr>`).join("\n")}</table>`;

// 7. Ses
h += `<h2>7. Hâfız okuyuşu</h2>
<p>Uygulamadaki okuyuş Wikimedia Commons’ta açık lisansla yayımlanmış <b>Aaqib Azeez</b> kıraatidir (Hafs; CC0 ve CC BY-SA 4.0). Sure kayıtları
bilgisayarla ayet ayet bölündü. Bir hocanın okuyuşu dinleyip uygun bulması (tecvid hatası, Hafs’a uygunluk) önemlidir. Fecr suresinin kaydı yoktur.</p>`;
if (rp) {
  const amb = rp.filter(r => r.ok && !r.net), ist = rp.filter(r => r.istiaze);
  h += `<p>Kayıt başında euzü besmele bulunan sureler: ${ist.map(r => esc(Q.names[r.s])).join(", ") || "yok"}. Kulakla bakılması önerilen yerler (ayet sınırları doğru mu):</p>
<table><tr><th>Sure</th><th>Ayet içindeki uzun duraklama</th><th>Kontrol</th></tr>
${amb.map(r => `<tr><td>${box}${esc(Q.names[r.s])}</td><td>${(r.atlanan || []).map(a => `${esc(a.birim.replace(/^ayet_\d+_0*/, ""))}. ayette ${a.d} sn`).join(", ") || "—"}</td><td></td></tr>`).join("\n")}</table>`;
}
h += `<p class="muted" style="margin-top:40px">Kur’an metni: Tanzil Project (tanzil.net), CC BY 3.0, değiştirilmeden. Bu paket <code>node tools/hoca-paketi.mjs</code> ile üretilir.</p></body></html>`;

fs.writeFileSync(path.join(root, "docs/hoca-paketi.html"), h);
console.log(`docs/hoca-paketi.html: ${D.dersler.length} ders, ${K.length} kural, ${ORN.length} örnek, ${OKN.length} okunuş, ${SZ.length} terim, ${unsure.length} belirsiz yer, ${marks.length} durak işareti (${Math.round(h.length / 1024)} KB)`);
