"use strict";
// {{APP_NAME}}: Kur'an'ı doğru okumayı öğreten tecvid uygulaması. Veri DATA("ad") ile okunur.
// Kurgu Tilmiz Osmanlıca'dan (Dersler · Antrenman · Gelişim, ustalık motoru, rozetler), kapsam Tilmiz'den (hatırlatmalar, sözlük).
// Tembel veri (Mushaf): sitede ayrı dosyadan, tek dosyalık sürümde sayfaya gömülü
async function dataLazy(id) { const U = window.__TT_LAZY; if (U && U[id]) { const r = await fetch(U[id]); if (!r.ok) throw new Error(r.status); return r.json(); } return JSON.parse(document.getElementById(id).textContent); }
const DATA = id => { const D = window.__TT_DATA; if (D) return D[id]; return JSON.parse(document.getElementById(id).textContent); };
// ---------- veri ----------
const Q = DATA("quran"), KR = DATA("kurallar"), ORN = DATA("ornekler"), DRS = DATA("dersler"), VKF = DATA("vakif"), OKN = DATA("okunus"), SOZ = DATA("sozluk"), ELF = DATA("elifba");
TJ.setBasmala(Q.s[1][0]);
const RULE = Object.fromEntries(KR.map(r => [r.id, r]));
const LES = DRS.dersler, LIDX = Object.fromEntries(LES.map((L, k) => [L.id, k]));
const SECS = DRS.gruplar.map(([id, t]) => ({ id, t }));
const SURAS = Object.keys(Q.s).map(Number).sort((a, b) => a - b);
const LETTERS = "ءبتثجحخدذرزسشصضطظعغفقكلمنهوي";

// ---------- yardımcılar ----------
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick1 = a => a[Math.floor(Math.random() * a.length)];
function pickW(items, w) { const ws = items.map(w), sum = ws.reduce((a, b) => a + b, 0); let r = Math.random() * sum; for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; }
const dayStr = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const fmt = n => Number(n).toLocaleString("tr-TR");
const NFD = s => s.normalize("NFD");
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600); }
const AR_RUN = /[؀-ۿݐ-ݿࢠ-ࣿ]+(?:[ ،][؀-ۿݐ-ݿࢠ-ࣿ]+)*/g;
const arWrap = h => h.split(/(<[^>]*>)/).map(p => p.startsWith("<") ? p : p.replace(AR_RUN, m => `<span class="ar" lang="ar">${m}</span>`)).join("");
const refName = ref => { const [s, a] = ref.split(":"); return `${Q.names[s]} ${a}`; };
// Ayet metni (Tanzil, değiştirilmeden); ilk ayetteki besmele gösterimde ayrılır
function ayah(ref) { const [s, a] = ref.split(":").map(Number); const t = (Q.s[s] && Q.s[s][a - 1]) || Q.x[ref]; return t ? TJ.splitBasmala(s, a, t) : null; }
const ANC = {}; // çözümleme önbelleği
const anOf = ref => ANC[ref] || (ANC[ref] = TJ.analyze(ayah(ref).t));
// Metinlerdeki [[sure:ayet|kelimeler]] alıntısı Tanzil metninden harfi harfine alınır
function quote(ref, words) {
  const A = ayah(ref); if (!A) return null;
  const toks = A.t.split(" "), want = words.split(" ").map(NFD);
  for (let i = 0; i + want.length <= toks.length; i++) if (want.every((w, j) => NFD(toks[i + j]) === w)) return toks.slice(i, i + want.length).join(" ");
  return null;
}
function rich(h) {
  return String(h).split(/(\[\[[^\]]+\]\])/).map(p => {
    const m = p.match(/^\[\[([\d:]+)\|(.+)\]\]$/);
    if (!m) return arWrap(p);
    const q = quote(m[1], m[2]);
    const sp = q && quoteSpan(m[1], m[2]), k = sp && SES.has(`kelime:${m[1]}:${sp[0]}-${sp[1]}`) ? `kelime:${m[1]}:${sp[0]}-${sp[1]}` : "";
    return q ? `<span class="ar q${k ? " qs" : ""}" lang="ar" title="${esc(refName(m[1]))}"${k ? ` data-ses="${k}" role="button" tabindex="0"` : ""}>${q}</span>` : `<span class="ar" lang="ar">${esc(m[2])}</span>`;
  }).join("");
}

// ---------- kayıt ----------
const KEY = "tilmiz-tecvid-v1";
const DEF = () => ({ v: 2, t: 0, set: { seq: true, fx: true, hap: true, theme: "auto", acc: "firuze", tj: { nm: true, med: true, klk: true, lr: true } }, streak: { last: "", c: 0 }, log: {}, les: {}, unl: {}, pr: {}, err: {}, rd: {}, oku: {}, bd: {}, pf: {}, ms: {}, m: {}, dn: 0, welcomed: 0 });
const obj = x => x && typeof x === "object" && !Array.isArray(x) ? x : {};
function normalize(o) {
  const d = DEF(); o = obj(o);
  const old = (+o.v || 1) < 2;
  const set = Object.assign(d.set, obj(o.set)); set.tj = Object.assign(DEF().set.tj, obj(obj(o.set).tj));
  const r = Object.assign(d, o, { set, streak: Object.assign(d.streak, obj(o.streak)), log: obj(o.log), les: obj(o.les), unl: obj(o.unl), pr: obj(o.pr), err: obj(o.err), rd: obj(o.rd), oku: obj(o.oku), bd: old ? {} : obj(o.bd), pf: obj(o.pf), ms: obj(o.ms), m: obj(o.m), mp: obj(o.mp), dn: +o.dn || 0 });
  if (old) { // 1. sürüm: yıldızlı tekrar ve XP kaldırıldı; geçilen dersler (8'de 6) tamamlanmış sayılır
    for (const [k, s] of Object.entries(obj(o.ls))) if (LIDX[k] !== undefined) r.les[k] = (s.b || 0) >= 6 ? { n: 1, ok: 1, at: dayStr() } : { n: 0 };
    for (const [k, m] of Object.entries(obj(o.md))) r.pr[k] = { r: m.r || 0, w: m.w || 0 };
  }
  for (const k of ["p", "day", "xp", "ls", "md"]) delete r[k];
  delete r.set.goal; delete r.set.daily; delete r.set.auto;
  r.v = 2; return r;
}
let S = DEF();
let loadErr = "";
try {
  const raw = localStorage.getItem(KEY);
  if (raw) try { S = normalize(JSON.parse(raw)); } catch (e) {
    // Okunamayan kayıt silinmez: ayrı bir anahtara taşınır, uygulama boş kayıtla açılır ve kullanıcıya söylenir
    try { localStorage.setItem(KEY + "-okunamadi-" + Date.now(), raw); } catch (x) {}
    loadErr = "Önceki kayıt okunamadı; silinmedi, ayrı saklandı. Yedek dosyan varsa Ayarlar → Geri yükle.";
  }
} catch (e) {}
// Ortak köken tarayıcı depolamasını Tilmiz uygulamaları paylaşır; tarayıcıdan kalıcı depolama istenir
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
// Kayıt boyutu (karakter): Ayarlar'da gösterilir; kökenin bütün localStorage'ı da ölçülür (K1, ortak kota)
const saveSize = () => { try { return (localStorage.getItem(KEY) || "").length; } catch (e) { return 0; } };
function originSize() { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || "").length; } } catch (e) {} return n; }
let saveFailed = false;
function saveBanner(on) {
  let b = document.getElementById("saveErr");
  if (!on) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement("div"); b.id = "saveErr"; b.setAttribute("role", "alert");
  b.innerHTML = `<span>⚠️ İlerleme kaydedilemedi (tarayıcı depolaması dolu ya da kapalı).</span><button class="btn" id="saveRetry">Yeniden dene</button>`;
  document.body.appendChild(b);
  b.querySelector("#saveRetry").onclick = () => { save(); if (!saveFailed) toast("Kaydedildi."); };
}
function save() {
  S.t = Date.now(); if (S.nbReset && !localEmpty()) delete S.nbReset;
  // K1: hata yutulmaz; bellekteki son durum her kayıtta yeniden denenir, başarılı olunca uyarı kalkar
  try { localStorage.setItem(KEY, JSON.stringify(S)); if (saveFailed) { saveFailed = false; saveBanner(false); } }
  catch (e) { saveFailed = true; try { saveBanner(true); } catch (x) {} }
  try { natBackup(); } catch (e) {} // Android uygulamasına yedek (notify.js; kanal yoksa bir şey yapmaz)
}

// ---------- ses efektleri ve titreşim ----------
let actx = null;
function fx(ok) {
  if (!S.set.fx) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime, notes = ok ? [660, 880] : [220, 180];
    notes.forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16); o.connect(g).connect(actx.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.18); });
  } catch (e) {}
}
function buzz(ok) { try { if (S.set.hap && navigator.vibrate) navigator.vibrate(ok ? 15 : [35, 50, 35]); } catch (e) {} }
// Hâfız okuyuşu: yalnızca indirilmiş ses paketinde karşılığı varsa düğme görünür (cihaz TTS'i kullanılmaz)
const sesBtn = (key, label = "Hâfızdan dinle") => SES.has(key) ? `<button class="listen" data-ses="${esc(key)}">🔊 ${esc(label)}</button>` : "";

// Ses paketi indirme kartı (Dersler ve Antrenman'da; “Sonra” deyince 7 gün, “Bir daha sorma” ile hiç gösterilmez)
// Kelimenin hâfız sesi: pakette o kelime (ya da kelime aralığı) ayrı kesilmişse o, yoksa ayetin tamamı
const wordKey = (ref, a, b) => SES.has(`kelime:${ref}:${a}-${b}`) ? `kelime:${ref}:${a}-${b}` : SES.has("ayet:" + ref) ? "ayet:" + ref : "";
const quoteSpan = (ref, words) => { const W = anOf(ref).words.map(w => NFD(w.t)), ws = words.split(" ").map(NFD).filter(w => W.includes(w)); for (let i = 0; i + ws.length <= W.length; i++) if (ws.length && ws.every((w, j) => W[i + j] === w)) return [i, i + ws.length - 1]; return null; };
let sesInfo = null, sesBusy = null;
const mb = b => (b / 1048576).toFixed(0) + " MB";
function sesCard() {
  if (!SES.available() || !SES.loaded() || SES.ready() || S.sesNo === 1 || (S.sesNo && S.sesNo > Date.now())) return "";
  if (!sesInfo) SES.info().then(i => { sesInfo = i || { bytes: 0 }; if (i && $("#sesCard")) render(); });
  return `<section class="nudge" id="sesCard"><b>🔊 Hâfız okuyuşunu indir</b>
    <p>${esc(sesInfo && sesInfo.okuyan || "Hâfız")} okuyuşuyla Fâtiha, Amme cüzü ve alıştırmalardaki bütün ayetleri dinleyebilirsin: her soruda ve Kur’an’dan oku’da.${sesInfo && sesInfo.bytes ? ` Bir kez indirilir (${mb(sesInfo.bytes)}), sonra internetsiz çalışır.` : ""}</p>
    ${sesBusy ? `<div class="meter"><i style="width:${Math.round(100 * sesBusy.i / sesBusy.n)}%"></i></div><p class="note mut">İndiriliyor: ${sesBusy.i}/${sesBusy.n}</p>` : `<div class="row"><button class="btn primary" id="sesGo">${sesPartTxt() || "İndir"}</button><button class="btn" id="sesLater">Sonra</button></div><div class="links"><button class="linkbtn" id="sesNever">Bir daha sorma</button></div>`}</section>`;
}
function bindSesCard() {
  const g = $("#sesGo"); if (g) g.onclick = sesInstall;
  const l = $("#sesLater"); if (l) l.onclick = () => { S.sesNo = Date.now() + 7 * 864e5; save(); render(); };
  const n = $("#sesNever"); if (n) n.onclick = () => { S.sesNo = 1; save(); toast("Tamam. Ayarlar → Hâfız okuyuşu bölümünden indirebilirsin."); render(); };
}
// T1: yarıda kalan indirme (kaç dosyanın hazır olduğu) kayıtta durur; düğme “x/y hazır · Devam et” olur
function sesPart(i, n) { if (i === undefined) { if (S.sesP) { delete S.sesP; save(); } return; } if (i % 25 === 0 || i === n) { S.sesP = { i, n }; save(); } }
const sesPartTxt = () => S.sesP && !SES.ready() ? `${S.sesP.i}/${S.sesP.n} hazır · Devam et` : "";
async function sesInstall() {
  if (sesBusy) return;
  sesBusy = { i: 0, n: 1 }; render();
  try { await SES.install((i, n) => { sesBusy = { i, n }; sesPart(i, n); const c = $("#sesCard"); if (c && i % 10 === 0) render(); }); sesPart(); toast("Hâfız okuyuşu indirildi."); }
  catch (e) { toast("İndirme yarıda kaldı. İnternet bağlantını kontrol edip “Devam et”e bas; inenler yeniden inmez."); }
  sesBusy = null; render();
}

// ---------- günlük kayıt ve seri ----------
function logDay(f, n) { const e = S.log[dayStr()] = S.log[dayStr()] || {}; e[f] = (e[f] || 0) + n; if (typeof habitPing === "function") try { habitPing(); } catch (x) {} }
function markStudy() { const t = dayStr(); if (S.streak.last === t) return; const y = new Date(); y.setDate(y.getDate() - 1); S.streak.c = S.streak.last === dayStr(y) ? S.streak.c + 1 : 1; S.streak.last = t; }
function streakNow() { const y = new Date(); y.setDate(y.getDate() - 1); return (S.streak.last === dayStr() || S.streak.last === dayStr(y)) ? S.streak.c : 0; }
function tick(ok) { logDay("a", 1); if (ok) logDay("c", 1); markStudy(); }

// ---------- dersler ----------
// Tek yol, sırayla. Bir ders, her birimi art arda 2 kez doğru cevaplanınca biter.
const NEED = 2;
const lesOf = L => S.les[L.id] || null;
const passed = L => !!(lesOf(L) || {}).ok;
const skipped = L => !!(lesOf(L) || {}).skip; // ilk açılışta “harfleri biliyorum” denince atlanan Elifbâ dersleri: geçilmiş sayılır, başarı ve rozet sayılmaz
const earnedL = L => passed(L) && !skipped(L);
const lesUnlocked = k => S.set.seq === false || k === 0 || k === FIRST_TJ || passed(LES[k - 1]) || !!S.unl[LES[k].id] || !!lesOf(LES[k]);
const lesOpen = L => S.set.seq === false || !!lesOf(L) || passed(L) || !!S.unl[L.id];
// Elifbâ (Kur’an’ı okumayı öğren) ayrı bir başlangıç yolu: harekeli okuyabilen doğrudan tecvide geçer
const isElf = L => L.g === "elifba";
const FIRST_TJ = LES.findIndex(L => !isElf(L));
const elfSkip = () => S.elf === "gec" || (S.elf !== "ogren" && LES.some(L => !isElf(L) && lesOf(L)));
function nextLesson() { return LES.findIndex(L => !passed(L) && !(elfSkip() && isElf(L))); }
function lesDone(L) {
  const s = S.les[L.id] = S.les[L.id] || { n: 0 }, first = !s.ok;
  s.n = (s.n || 0) + 1; s.ok = 1; s.at = dayStr();
  if (first) { logDay("L", 1); markStudy(); }
  save(); return first;
}

// ---------- okumaya dönük soru üretimi ----------
// Hiçbir soru kural adını sormaz: nasıl okunur, nerede uzatılır, nerede genizden okunur, nerede durulur.
// Doğru yerler tecvid çözümleyicisinden (src/tecvid.js) ve doğrulanmış örneklerden (data/ornekler.json) gelir.
const EXAMPLES = [];
for (const [r, ref, word] of ORN) {
  const an = anOf(ref), wi = an.words.findIndex(w => w.t === word), inst = an.rules.find(x => x.r === r && x.p[0][0] === wi);
  if (inst) EXAMPLES.push({ id: `${r}:${ref}:${wi}`, r, ref, wi, pos: inst.p, L: RULE[r].ders });
}
const NASAL = new Set(["idgam_g", "ihfa", "iklab", "ihfa_s", "idgam_mim", "gunne"]);
const SILENT = new Set(["idgam_bg", "idgam_misl", "idgam_mutecanis", "idgam_mutekarib", "lam_sems"]);
const STOP_RULES = new Set(["kalkale_k", "med_ariz", "med_lin", "med_ivaz"]);
const LEN = { med_tabii: "2", med_bedel: "2", med_ivaz: "2", med_sila_k: "2", med_muttasil: "45", med_munfasil: "45", med_sila_t: "45", med_lazim: "6", med_ariz: "246", med_lin: "246" };
const LEN_TXT = { 2: "2 hareke (bir elif)", 45: "4–5 hareke", 6: "6 hareke (üç elif)", 246: "Durunca 2, 4 ya da 6 hareke" };
const ARIZ_TXT = ["2, 4 veya 6 hareke", "Yalnız 2 hareke", "Yalnız 6 hareke", "Yalnız 4 veya 5 hareke"];
const NUN_HOW = { izhar: "Açıkça, ğunnesiz", idgam_g: "Sonraki harfe katılarak, ğunneyle", idgam_bg: "Sonraki harfe tamamen katılarak, ğunnesiz", iklab: "Mîme dönüşerek, ğunneyle", ihfa: "Gizlenerek, genizden ğunneyle" };
const MIM_HOW = { izhar_s: "Açıkça (dudaklar kapanır, ğunnesiz)", ihfa_s: "Gizlenerek, ğunneyle (dudaklar hafifçe kapanır)", idgam_mim: "Sonraki mîme katılarak, ğunneyle" };
const DESC = { "ء": "Kısa bir kesinti (hemze)", "ه": "Yumuşak h (Türkçedeki gibi)", "ع": "Gırtlak sıkılarak çıkan ‘ayn’ sesi", "ح": "Nefesli, sert h (hırıltısız)", "غ": "Gargara gibi, sesli ğ", "خ": "Hırıltılı h (damağın arkasından)",
  "ق": "Kalın, derin k (dilin en arkasından)", "ك": "İnce k (Türkçedeki gibi)", "ث": "Peltek s (dil ucu dişlere değer)", "س": "Türkçedeki s", "ص": "Kalın s", "ز": "Türkçedeki z", "ذ": "Peltek, ince z", "ظ": "Peltek, kalın z",
  "ت": "Türkçedeki t", "ط": "Kalın t", "د": "Türkçedeki d", "ض": "Kalın d (dilin yanından)" };
const ISTILA = "خصضغطقظ";
// Şık kuralları (bütün sorular): doğru cevapla aynı anlama gelen, onu kapsayan ya da onun da doğru sayılabileceği bir yanlış şık konmaz.
// Çiftler [doğru, yanında olamayacak şık]; yeni soru türü yazarken buraya ekle (test: "şıklarda eş anlam ve kapsama yok").
const CLASH = [
  ["Durmak gerekir.", "Dur."], ["Dur.", "Durmak gerekir."], ["Durmak iyi olur.", "Dur."], ["Dur.", "Durmak iyi olur."],
  ["Durmak caiz ama geçmek daha iyidir.", "Nefes yetmezse durulabilir; geçmek daha iyidir."], ["Nefes yetmezse durulabilir; geçmek daha iyidir.", "Durmak caiz ama geçmek daha iyidir."],
  ["*", "Önceki işaret gibidir."], // kezâlik önceki işaretin anlamını alır: başka bir işaretin yanlış şıkkı olarak doğru sayılabilir
  ["Medd-i ârız", "Medd-i lîn"], ["Medd-i lîn", "Medd-i ârız"], ["Medd-i ârız", "Medd-i tabîî"],
];
const clash = (c, w) => CLASH.some(([a, b]) => (a === c || a === "*") && b === w);
function opts4(correct, wrongs, n = 4) { const seen = new Set([correct]), o = [{ h: correct, ok: true }]; for (const w of wrongs) { if (o.length >= n) break; if (seen.has(w) || clash(correct, w)) continue; seen.add(w); o.push({ h: w, ok: false }); } return shuffle(o); }
// Bir ayetteki kelime(ler)i harf harf (dokunulabilir) gösterir
const wordSpan = (an, ws) => { const a = Math.min(...ws), b = Math.max(...ws), out = []; for (let w = a; w <= b; w++) out.push(w); return out; };
function hlHtml(ref, pos, ws) {
  const an = anOf(ref), on = new Set(pos.map(p => p.join(":"))), show = ws || wordSpan(an, pos.map(p => p[0]));
  return show.map(w => an.words[w].cl.map((c, ci) => on.has(w + ":" + ci) ? `<span class="hl">${c.s}</span>` : c.s).join("")).join(" ");
}
const posOf = (an, ws, rules, pick = p => p) => { const set = new Set(), wsS = new Set(ws); for (const r of an.rules) if (rules(r.r)) for (const p of pick(r.p, r)) if (wsS.has(p[0])) set.add(p.join(":")); return set; };
// Ğunne yeri: ihfâ, iklâb ve ihfâ-i şefevîde nûn/mîmin kendisi; idğâmda ve şeddede katılan harf de
const nasalPos = (p, r) => ["ihfa", "iklab", "ihfa_s"].includes(r.r) ? p.slice(0, 1) : p;
const maddPos = (p, r) => r.r === "med_ariz" ? p.slice(0, -1) : r.r === "med_lin" ? p.slice(0, 1) : p;
const stopCtx = (ex, an) => STOP_RULES.has(ex.r) || ex.pos.some(p => p[0] === an.words.length - 1) ? "Ayet sonunda durarak" : "";
// Örneğe göre bir okuma sorusu
function exQ(ex) {
  const an = anOf(ex.ref), ws = wordSpan(an, ex.pos.map(p => p[0])), r = ex.r, first = an.words[ex.pos[0][0]].cl[ex.pos[0][1]];
  const base = { rule: r, ref: ex.ref, info: RULE[r].kisa, ctx: stopCtx(ex, an), wk: [ws[0], ws[ws.length - 1]] };
  const tap = (prompt, targets) => Object.assign(base, { kind: "tap", q: prompt, ws, targets: [...targets] });
  const opt = (prompt, correct, all) => Object.assign(base, { q: prompt, show: hlHtml(ex.ref, ex.pos, ws), opts: opts4(correct, shuffle(all.filter(x => x !== correct))) });
  const types = [];
  if (NUN_HOW[r]) { types.push(() => opt(first.tn ? "İşaretli tenvin nasıl okunur?" : "İşaretli nûn nasıl okunur?", NUN_HOW[r], Object.values(NUN_HOW))); if (NASAL.has(r)) types.push(() => tap("Genizden, ğunneyle okuduğun harfe dokun.", posOf(an, ws, x => NASAL.has(x), nasalPos))); if (r === "idgam_bg" && !first.tn) types.push(() => tap("Okunmayan harfe dokun.", silentPos(an, ws))); }
  else if (MIM_HOW[r]) { types.push(() => opt("İşaretli mîm nasıl okunur?", MIM_HOW[r], Object.values(MIM_HOW))); if (NASAL.has(r)) types.push(() => tap("Genizden, ğunneyle okuduğun harfe dokun.", posOf(an, ws, x => NASAL.has(x), nasalPos))); }
  else if (r === "gunne") types.push(() => tap("Şeddeli olduğu için genizden, ğunneyle okuduğun harfe dokun.", posOf(an, ws, x => NASAL.has(x), nasalPos)));
  else if (r.startsWith("idgam_")) types.push(() => tap("Okunmayan harfe dokun.", silentPos(an, ws)));
  else if (LEN[r]) { types.push(() => tap("Uzatarak okuduğun harfe dokun.", posOf(an, ws, x => !!LEN[x], maddPos))); types.push(() => LEN[r] === "246" // G1 T-01: ârız ve lînde durunca 2, 4 ve 6’nın hepsi geçerli; tek süre soran şık yanlış sayılmaz
    ? opt("Durduğunda hangi sürelerin tümü geçerlidir?", ARIZ_TXT[0], ARIZ_TXT.slice(1))
    : opt("İşaretli yer ne kadar uzatılır?", LEN_TXT[LEN[r]], Object.values(LEN_TXT))); }
  else if (r.startsWith("kalkale")) types.push(() => tap("Sesi yaylanan (kalkale yapılan) harfe dokun.", posOf(an, ws, x => x.startsWith("kalkale"))));
  else if (r.startsWith("lam_")) { types.push(() => opt("İşaretli lâm okunur mu?", r === "lam_kamer" ? "Okunur (açıkça)" : "Okunmaz, sonraki harf şeddeli okunur", ["Okunur (açıkça)", "Okunmaz, sonraki harf şeddeli okunur"])); if (r === "lam_sems") types.push(() => tap("Okunmayan harfe dokun.", silentPos(an, ws))); }
  else if (r.startsWith("ra_")) types.push(() => opt("İşaretli râ nasıl okunur?", r === "ra_kalin" ? "Kalın" : "İnce", ["Kalın", "İnce"]));
  else if (r.startsWith("celal_")) types.push(() => opt("Allah lafzındaki işaretli lâm nasıl okunur?", r === "celal_kalin" ? "Kalın" : "İnce", ["Kalın", "İnce"]));
  return pick1(types)();
}
// “Ayette bul”: ayetin tamamı gösterilir, kullanıcı kelimeye dokunur. Doğru cevap: o ayette bu okunuşun geçtiği bütün kelimeler.
// Derslerde okumaya dönük sorulur; kural adıyla soran biçimi yalnızca Kuralı bul'da.
const BUL = {
  nasal: { has: r => NASAL.has(r), pick: nasalPos, q: "Bu ayette genizden, ğunneyle okuduğun bir kelimeye dokun." },
  silent: { has: r => SILENT.has(r), pick: null, q: "Bu ayette bir harfin okunmayıp sonraki harfe katıldığı bir kelimeye dokun." },
  uzun: { has: r => ["med_muttasil", "med_munfasil", "med_lazim", "med_sila_t"].includes(r), pick: maddPos, q: "Bu ayette 4 hareke ya da daha uzun uzatılan bir kelimeye dokun." },
  kalkale: { has: r => r.startsWith("kalkale"), pick: null, q: "Bu ayette sesi yaylanan (kalkale yapılan) bir kelimeye dokun." },
};
const bulCat = r => Object.keys(BUL).find(k => BUL[k].has(r));
const BUL_REFS = (() => { const out = []; for (const s of SURAS) Q.s[s].forEach((t, k) => { const ref = s + ":" + (k + 1), an = anOf(ref); if (an.words.length >= 3 && an.words.length <= 12) out.push(ref); }); return out; })();
// Bir ayette, verilen kurallara ait konumların bulunduğu kelimeler (okunmayan harf sorusunda tenvinli idğâm hariç)
function bulWords(an, has, pick) {
  const set = new Set();
  for (const r of an.rules) if (has(r.r)) {
    let ps = pick ? pick(r.p, r) : r.p;
    if (has === BUL.silent.has) { const c = an.words[r.p[0][0]].cl[r.p[0][1]]; if (c.tn) continue; ps = [r.p[0]]; }
    for (const p of ps) set.add(p[0]);
  }
  return [...set];
}
function bulQ(cat, rules) {
  const B = BUL[cat], cands = shuffle(BUL_REFS);
  for (const ref of cands) {
    const an = anOf(ref);
    if (rules && !an.rules.some(r => rules.includes(r.r))) continue;
    const t = bulWords(an, B.has, B.pick);
    if (t.length && t.length < an.words.length) return { kind: "word", rule: rules ? rules[0] : cat, ref, targets: t, q: B.q, info: rules ? RULE[rules[0]].kisa : "", ctx: "Ayet sonunda durarak" };
  }
  return null;
}
// Kuralı bul'un ayette kelime biçimi (kural adıyla)
function bulKuralQ(rule) {
  for (const ref of shuffle(BUL_REFS)) {
    const an = anOf(ref), t = bulWords(an, r => r === rule, null);
    if (t.length && t.length < an.words.length) return { kind: "word", rule, ref, targets: t, q: `Bu ayette ${RULE[rule].ad} hangi kelimede?`, info: RULE[rule].kisa, ctx: "Ayet sonunda durarak" };
  }
  return null;
}
// Okunmayan harfler: sonrakine katılanlar ve yazılıp okunmayanlar (ٱ, ۟, tenvinden sonraki elif)
function silentPos(an, ws) {
  const set = posOf(an, ws, x => SILENT.has(x), (p, r) => { const c = an.words[p[0][0]].cl[p[0][1]]; return c.tn ? [] : [p[0]]; });
  for (const w of ws) an.words[w].cl.forEach((c, ci) => { if (!TJ.spoken(an.words[w].cl, ci) && !c.wasl && !(c.b === "ـ")) set.add(w + ":" + ci); });
  return set;
}
// Harf sorusu: ayet kelimesinde işaretli harf nasıl okunur? (aynı gruptaki harflerin tarifleri seçenek olur)
const HAMZA = "ءأإؤئ";
const LETTER_POOL = (() => { // harf → [ref, kelime, küme] (Amme ve Fâtiha)
  const P = {};
  for (const s of SURAS) Q.s[s].forEach((t, k) => { const ref = s + ":" + (k + 1), an = anOf(ref); an.words.forEach((w, wi) => w.cl.forEach((c, ci) => {
    if (!TJ.spoken(w.cl, ci)) return; const key = HAMZA.includes(c.b) || c.hz ? "ء" : c.b; if (!DESC[key]) return;
    (P[key] = P[key] || []).push([ref, wi, ci]); })); });
  return P;
})();
// Rastgele kelime seçen sorular, pakette ayrı kaydı olan (yalnızca o kelimeyi çalan) kelimeleri seçer; hiç yoksa hepsinden
const hasClip = (ref, a, b = a) => SES.has(`kelime:${ref}:${a}-${b}`);
const pickClip = (list, f) => { const c = list.filter(x => f(x)); return pick1(c.length ? c : list); };
function harfQ(ch, group) {
  const [ref, wi, ci] = pickClip(LETTER_POOL[ch], x => hasClip(x[0], x[1]));
  return { letter: ch, ref, wk: [wi, wi], sesKey: "harf:" + ch, q: "İşaretli harf nasıl okunur?", show: hlHtml(ref, [[wi, ci]], [wi]), opts: opts4(DESC[ch], shuffle([...group].filter(x => x !== ch && DESC[x]).map(x => DESC[x]))), info: `${ch}: ${DESC[ch]}` };
}
const KALIN_POOL = (() => { const out = []; for (const s of SURAS) Q.s[s].forEach((t, k) => { const ref = s + ":" + (k + 1), an = anOf(ref); an.words.forEach((w, wi) => { const n = w.cl.filter((c, ci) => ISTILA.includes(c.b) && TJ.spoken(w.cl, ci)).length; if (n >= 1 && w.cl.length >= 3) out.push([ref, wi]); }); }); return out; })();
function kalinTapQ() {
  const [ref, wi] = pickClip(KALIN_POOL, x => hasClip(x[0], x[1])), an = anOf(ref), t = new Set();
  an.words[wi].cl.forEach((c, ci) => { if (ISTILA.includes(c.b) && TJ.spoken(an.words[wi].cl, ci)) t.add(wi + ":" + ci); });
  return { kind: "tap", rule: "kalin", ref, ws: [wi], wk: [wi, wi], targets: [...t], q: "Her zaman kalın okunan harfe dokun.", info: "Her zaman kalın okunan harfler: خ ص ض غ ط ق ظ" };
}
// Soyut sorular (harf, işaret) için Kur’an’dan örnek yer: geri bildirimde gösterilir, hâfız okuyuşu o ayetten dinletilir.
// Yalnızca ses paketindeki ayetler aranır (Fâtiha, Amme ve ders örneklerinin tek ayetleri).
const EXREFS = [...SURAS.flatMap(s => Q.s[s].map((_, k) => s + ":" + (k + 1))), ...Object.keys(Q.x)];
const EXC = {};
const bkey = c => HAMZA.includes(c.b) || c.hz ? "ء" : c.b;
function exFind(key, test) { // test(an, wi) → konum listesi ya da null
  if (!EXC[key]) { const out = []; for (const ref of EXREFS) { const an = anOf(ref); an.words.forEach((w, wi) => { const pos = test(an, wi); if (pos) out.push([ref, pos]); }); } EXC[key] = out; }
  return EXC[key].length ? pickClip(EXC[key], ([ref, pos]) => { const ws = pos.map(p => p[0]); return hasClip(ref, Math.min(...ws), Math.max(...ws)); }) : null;
}
const ruleAt = (an, wi, rules, next) => { for (const x of an.rules) if (rules.includes(x.r) && x.p[0][0] === wi && (!next || next(x))) return x.p; return null; };
function exAt(f, label = "Örnek") {
  if (!f) return {};
  const [ref, pos] = f, ws = wordSpan(anOf(ref), pos.map(p => p[0]));
  return { ref, wk: [ws[0], ws[ws.length - 1]], ex: `${esc(label)}: <span class="ar">${hlHtml(ref, pos, ws)}</span> <span class="mut">(${esc(refName(ref))})</span>` };
}
function kalinOptQ() { const ch = pick1([...ISTILA]); return { rule: "kalin", q: "Hangisi her zaman kalın okunan bir harftir?", opts: opts4(`<span class="ar">${ch}</span>`, shuffle([..."سهتدذكز"]).map(x => `<span class="ar">${x}</span>`)), info: "Her zaman kalın okunan harfler: خ ص ض غ ط ق ظ",
  ...exAt(exFind("k:" + ch, (an, wi) => { const cl = an.words[wi].cl, ci = cl.findIndex((c, i) => c.b === ch && TJ.spoken(cl, i)); return ci < 0 ? null : [[wi, ci]]; })) }; }
function nunHarfQ() { const ch = pick1([...LETTERS].filter(x => x !== "ن")), r = "ءهعحغخ".includes(ch) ? "izhar" : "ينمو".includes(ch) ? "idgam_g" : "لر".includes(ch) ? "idgam_bg" : ch === "ب" ? "iklab" : "ihfa"; return { rule: r, q: "Kelime sonundaki sakin nûn ya da tenvinden sonra, geçerek okurken sonraki kelime bu harfle başlarsa nûn nasıl okunur?", show: ch, opts: opts4(NUN_HOW[r], shuffle(Object.values(NUN_HOW))), info: RULE[r].kisa,
  ...exAt(exFind("n:" + ch, (an, wi) => ruleAt(an, wi, ["izhar", "idgam_g", "idgam_bg", "iklab", "ihfa"], x => x.p[1] && bkey(an.words[x.p[1][0]].cl[x.p[1][1]]) === ch)) || exFind("n:" + r, (an, wi) => ruleAt(an, wi, [r]))) }; }
const KAMERI = "ءبجحخعغفقكمهوي";
function lamHarfQ() { const ch = pick1([...LETTERS]), k = KAMERI.includes(ch), A = "Lâm okunur", B = "Lâm okunmaz, bu harf şeddeli okunur"; return { rule: k ? "lam_kamer" : "lam_sems", q: "ٱلْ’dan sonra bu harf gelirse lâm okunur mu?", show: ch, opts: opts4(k ? A : B, [k ? B : A]), info: "Kamerî harfler (lâm okunur): " + [...KAMERI].join(" "),
  ...exAt(exFind("l:" + ch, (an, wi) => { const p = ruleAt(an, wi, ["lam_kamer", "lam_sems"]); if (!p) return null; const L = p[0][1], nx = an.words[wi].cl[L + 1]; return nx && bkey(nx) === ch ? [[wi, L], [wi, L + 1]] : null; }) || exFind("l:" + (k ? "k" : "s"), (an, wi) => ruleAt(an, wi, [k ? "lam_kamer" : "lam_sems"]))) }; }
// Türkiye mushafı işaretinin Medine yazımındaki karşılığı (ses örneği o işaretli ayetten; kezâlik ve kıf için en yakın: durmak evlâ)
const VK_MED = { t_m: "ۘ", t_t: "ۗ", t_c: "ۚ", t_z: "ۖ", t_s: "ۖ", t_la: "ۙ", t_k: "ۗ", t_kif: "ۗ" };
function vakifQ(set, x) {
  const lbl = set === "medine" ? "Medine mushafı" : "Türkiye’de basılan mushaflar", sym = set === "medine" ? x.s : VK_MED[x.id];
  const f = sym && exFind("v:" + sym, (an, wi) => an.words[wi].mk.some(m => m.includes(sym)) ? an.words[wi].cl.map((c, ci) => [wi, ci]) : null);
  return { mk: "u:vk:" + x.id, q: `${lbl}: bu işaret ne yapmanı söyler?`, show: `<span class="mk">${x.s}</span>`, opts: opts4(x.m, shuffle(VKF[set].filter(y => y.m !== x.m).map(y => y.m))), info: `${x.ad}: ${x.m}`,
    ...exAt(f, set === "medine" ? "Örnek (işaretten önceki kelime)" : `Medine yazımında benzeri (${sym})`) };
}
// Durunca son harf: ayet sonu kelimeleri
const STOP_POOL = (() => { const out = []; for (const s of SURAS) Q.s[s].forEach((t, k) => { const ref = s + ":" + (k + 1), an = anOf(ref), w = an.words.length - 1, cl = an.words[w].cl.filter(c => !c.sil), L = cl[cl.length - 1], P = cl[cl.length - 2];
  if (!L || !P) return; let kind = null;
  if ((L.b === "ا" || L.b === "ى") && L.bare && P.tn === "an") kind = "ivaz"; else if (L.b === "ة") kind = "he"; else if (!TJ.isMadd(cl, cl.length - 1) && !L.dag && !"اوىيۥۦ".includes(L.b) && !L.md) kind = "sakin";
  if (kind) out.push({ ref, w, kind }); }); return out; })();
const STOP_TXT = { sakin: "Son harf sakin (harekesiz) okunur", ivaz: "Tenvin yerine elifle uzatılır (…â)", he: "ة yerine h okunur" };
const HE_TXT = ["Sakin ه (h)", "Sakin ت (t)", "Ötreli ت (tü)"]; // G1 T-04: yuvarlak tâ için sesle sorulur (“sakin okunur” ile “h okunur” ikisi de doğru sanılabiliyordu)
function stopQ() { const x = pickClip(STOP_POOL, y => hasClip(y.ref, y.w)), an = anOf(x.ref), he = x.kind === "he"; return { rule: "vakif", ref: x.ref, wk: [x.w, x.w], q: he ? "Ayet sonunda durunca bu kelimeyi hangi sesle bitirirsin?" : "Ayet sonunda durursan bu kelimeyi nasıl bitirirsin?", show: an.words[x.w].t, opts: he ? opts4(HE_TXT[0], HE_TXT.slice(1)) : opts4(STOP_TXT[x.kind], [STOP_TXT.sakin, STOP_TXT.ivaz]), info: "Durunca son harf sakin okunur; iki üstünlü tenvin elifle uzatılır; yuvarlak ة, h okunur." }; }
// Latin harfli okunuş soruları (data/okunus.json, elle yazıldı)
function okunusQ(o) { const m = o.q.match(/^\[\[([\d:]+)\|(.+)\]\]$/); return { rule: "okunus", ref: m[1], wk: quoteSpan(m[1], m[2]) || undefined, q: "Nasıl okunur?", show: quote(m[1], m[2]) || m[2], ctx: o.s || "", opts: opts4(o.r, shuffle(o.o)), info: o.n, long: o.r.length > 24, sesKey: "okunus:" + (OKN.indexOf(o) + 1) }; }
// Dinleyerek ayırt etme: hâfızın doğru ve bilerek yanlış okuyuşu (ses paketinde ikisi de varsa)
function dinleQ(o) {
  const n = OKN.indexOf(o) + 1, m = o.q.match(/^\[\[([\d:]+)\|(.+)\]\]$/), first = Math.random() < 0.5;
  const keys = first ? ["okunus:" + n, "okunusY:" + n] : ["okunusY:" + n, "okunus:" + n];
  return { rule: "okunus", ref: m[1], q: "İki okuyuşu dinle: hangisi doğru?", show: quote(m[1], m[2]) || m[2], ctx: o.s || "", audio: keys, opts: [{ h: "1. okuyuş", ok: first }, { h: "2. okuyuş", ok: !first }], info: `Doğru okunuş: ${o.r}. ${o.n}`, sesKey: "okunus:" + n };
}

// Ders birimleri: her birim art arda NEED kez doğru cevaplanınca öğrenilmiş sayılır
// ---------- Elifbâ soruları ----------
// Harf adı, kelimede harf bulma, bitişik yazılışta harfi tanıma, hece okuma, hareke ve işaretler. Kelimeler Fâtiha ve Amme'den;
// ses: harf adı (harfad:X) ve hece (hece:بَ) kayıtları kullanıcı tarafından yapılır, kelimelerde hâfız okuyuşu çalar.
const HARF_ROW = Object.fromEntries(ELF.harfler.map(r => [r[0], r]));
const HRK = { "\u064E": [2, "Üstün"], "\u0650": [3, "Esre"], "\u064F": [4, "Ötre"] };
const ELF_WORDS = (() => { const out = []; for (const s of SURAS) Q.s[s].forEach((t, k) => { const ref = s + ":" + (k + 1); anOf(ref).words.forEach((w, wi) => out.push([ref, wi])); }); return out; })();
const EXC2 = {};
// Koşula uyan kelime ve harf konumları; kelimesi ayrı kesilmiş (sesi olan) kelimeler daha sık seçilir
function elfPick(key, test) {
  const L = EXC2[key] || (EXC2[key] = ELF_WORDS.map(([ref, wi]) => { const pos = test(anOf(ref).words[wi], wi); return pos && pos.length ? [ref, wi, pos] : null; }).filter(Boolean));
  return L.length ? pickClip(L, x => hasClip(x[0], x[1])) : null;
}
const bkeyC = c => HAMZA.includes(c.b) || c.hz ? "ء" : c.b;
const harfOpt = ch => `<span class="ar">${ch}</span> ${HARF_ROW[ch] ? HARF_ROW[ch][1] : "Hemze"}`;
function harfAdQ(ch, group) {
  const others = shuffle([...group].filter(x => x !== ch)).concat(shuffle(ELF.harfler.map(r => r[0]).filter(x => x !== ch && !group.includes(x))));
  return { letter: ch, sesKey: "harfad:" + ch, q: "Bu harfin adı ne?", show: ch, opts: opts4(HARF_ROW[ch] ? HARF_ROW[ch][1] : "Hemze", others.map(x => HARF_ROW[x] ? HARF_ROW[x][1] : "Hemze")), info: `${ch}: ${HARF_ROW[ch] ? HARF_ROW[ch][1] : "Hemze"}` };
}
function harfBulQ(ch) {
  const f = elfPick("b:" + ch, (w, wi) => w.cl.map((c, ci) => bkeyC(c) === ch && TJ.spoken(w.cl, ci) ? wi + ":" + ci : null).filter(Boolean)); if (!f) return harfAdQ(ch, ch);
  return { letter: ch, kind: "tap", ref: f[0], ws: [f[1]], wk: [f[1], f[1]], targets: f[2], q: `${HARF_ROW[ch] ? HARF_ROW[ch][1] : "Hemze"} (${ch}) harfine dokun.`, info: "" };
}
function bitisikQ() {
  const f = elfPick("bic", (w, wi) => w.cl.length >= 3 ? w.cl.map((c, ci) => HARF_ROW[c.b] && TJ.spoken(w.cl, ci) ? [wi, ci] : null).filter(Boolean) : null); const [ref, wi, list] = f, [, ci] = pick1(list);
  const ch = anOf(ref).words[wi].cl[ci].b, wrong = shuffle(ELF.harfler.map(r => r[0]).filter(x => x !== ch)).slice(0, 6);
  return { letter: ch, ref, wk: [wi, wi], q: "İşaretli harf hangisi?", show: hlHtml(ref, [[wi, ci]], [wi]), opts: opts4(harfOpt(ch), wrong.map(harfOpt)), info: "" };
}
function heceQ() {
  const r = pick1(ELF.harfler), h = pick1([2, 3, 4]), mk = ["", "", "\u064E", "\u0650", "\u064F"][h], base = r[0] === "ا" ? (h === 3 ? "إ" : "أ") : r[0], syl = base + mk;
  const wrong = [r[2], r[3], r[4]].filter((x, i) => i + 2 !== h).concat(shuffle(ELF.harfler.filter(x => x !== r)).slice(0, 3).map(x => x[h]));
  return { letter: r[0], sesKey: "hece:" + syl, q: "Nasıl okunur?", show: syl, opts: opts4(r[h], wrong), info: `${syl}: “${r[h]}”` };
}
function harekeQ() {
  const f = elfPick("hrk", (w, wi) => w.cl.map((c, ci) => { const k = Object.keys(HRK).find(m => c.m.includes(m)); return k && !c.m.includes("\u0651") && TJ.spoken(w.cl, ci) ? [wi, ci, k] : null; }).filter(Boolean)); const [ref, wi, list] = f, [, ci, k] = pick1(list);
  return { ref, wk: [wi, wi], q: "İşaretli harfin harekesi hangisi?", show: hlHtml(ref, [[wi, ci]], [wi]), opts: opts4(HRK[k][1], ["Üstün", "Esre", "Ötre", "Cezm (sükûn)"]), info: "Üstün harfin üstünde, esre altında eğik bir çizgi; ötre üstte küçük bir vav." };
}
const ISR = {
  sukun: ["Cezimli (sakin, harekesiz) harfe dokun.", c => c.m.includes("\u0652")],
  sedde: ["Şeddeli (iki kez okunan) harfe dokun.", c => c.m.includes("\u0651")],
  tenvin: ["Tenvinli harfe dokun (sonuna “n” eklenen).", c => /[\u064B-\u064D]/.test(c.m)],
};
function isaretQ(kind) {
  if (kind === "med" || kind === "sil") {
    if (kind === "med") { const e = pick1(EXAMPLES.filter(x => x.r === "med_tabii")), an = anOf(e.ref), ws = [e.pos[0][0]]; return { kind: "tap", ref: e.ref, ws, wk: [ws[0], ws[0]], q: "Sesi uzatan harfe (uzatma harfine) dokun.", targets: [...posOf(an, ws, x => x === "med_tabii", maddPos)], info: "Üstünden sonra ا, ötreden sonra و, esreden sonra ي sesi uzatır." }; }
    const f = elfPick("sil", (w, wi) => w.cl.map((c, ci) => c.m.includes("\u06DF") ? wi + ":" + ci : null).filter(Boolean)); return { kind: "tap", ref: f[0], ws: [f[1]], wk: [f[1], f[1]], targets: f[2], q: "Okunmayan harfe dokun (üstünde küçük halka olan).", info: "Üstünde ۟ işareti olan harf okunmaz." };
  }
  const [qt, test] = ISR[kind], f = elfPick("isr:" + kind, (w, wi) => w.cl.map((c, ci) => test(c) ? wi + ":" + ci : null).filter(Boolean));
  return { kind: "tap", ref: f[0], ws: [f[1]], wk: [f[1], f[1]], targets: f[2], q: qt, info: "" };
}
function lessonUnits(L) {
  const units = [];
  for (const spec of L.units) {
    const [k, v] = spec.split(":");
    if (k === "ex") {
      const exs = EXAMPLES.filter(e => v ? e.r === v : e.L === L.id); for (const e of shuffle(exs).slice(0, v ? 6 : 8)) units.push({ key: "ex:" + e.id, err: e.r, gen: () => exQ(e) });
      const rules = [...new Set(exs.map(e => e.r))], cats = [...new Set(rules.map(bulCat).filter(Boolean))];
      for (const c of cats) { const rs = rules.filter(r => bulCat(r) === c); if (bulQ(c, rs)) units.push({ key: "bul:" + c + ":" + L.id, err: rs[0], gen: () => bulQ(c, rs) }); }
    }
    else if (k === "elf") { for (const ch of v) units.push({ key: "elf:" + ch, err: ch, gen: () => harfAdQ(ch, v) }); }
    else if (k === "elfb") { for (const ch of v) units.push({ key: "elfb:" + ch, err: ch, gen: () => harfBulQ(ch) }); }
    else if (k === "ebic") for (let i = 0; i < 6; i++) units.push({ key: "ebic" + i, err: "bitisik", gen: bitisikQ });
    else if (k === "hece") for (let i = 0; i < 6; i++) units.push({ key: "hece" + i, err: "hece", gen: heceQ });
    else if (k === "hrk") for (let i = 0; i < 4; i++) units.push({ key: "hrk" + i, err: "hareke", gen: harekeQ });
    else if (k === "isr") for (let i = 0; i < 3; i++) units.push({ key: "isr_" + v + i, err: v, gen: () => isaretQ(v) });
    else if (k === "harf") { for (const ch of v) if (LETTER_POOL[ch]) units.push({ key: "harf:" + ch, err: ch, gen: () => harfQ(ch, v) }); }
    else if (k === "kalin") units.push({ key: "kalin1", err: "kalin", gen: kalinTapQ }, { key: "kalin2", err: "kalin", gen: kalinTapQ });
    else if (k === "kalin2") units.push({ key: "kalin3", err: "kalin", gen: kalinOptQ });
    else if (k === "okunus") OKN.filter(o => o.d === L.id).forEach((o, i) => { units.push({ key: "ok:" + L.id + i, err: "okunus", gen: () => okunusQ(o) }); const n = OKN.indexOf(o) + 1; if (SES.has("okunus:" + n) && SES.has("okunusY:" + n)) units.push({ key: "dn:" + L.id + i, err: "okunus", gen: () => dinleQ(o) }); });
    else if (k === "nunharf") units.push({ key: "nunharf1", err: "ihfa", gen: nunHarfQ }, { key: "nunharf2", err: "ihfa", gen: nunHarfQ });
    else if (k === "lamharf") units.push({ key: "lamharf", err: "lam_sems", gen: lamHarfQ });
    else if (k === "vakifson") for (let i = 0; i < 4; i++) units.push({ key: "stop" + i, err: "vakif", gen: stopQ });
    else if (k === "vakif") VKF[v].forEach(x => units.push({ key: "vk:" + x.id, err: "vakif", gen: () => vakifQ(v, x) }));
  }
  return units;
}
// Zorlanılanlar: yanlışta +2, doğruda −1 (karışık antrenmanda ağırlık)
// ---------- yüzdeler (arka plandaki istatistik) ----------
// Her bölümün yüzdesi: dersleri bitirmek en çok %50, antrenman ustalığı en çok %50.
// Ustalık soru türü başına tutulur (S.ms["bölüm|tür"], 0–1): doğruda kalan yolun %12'si eklenir, yanlışta %25 düşer.
// Bölümün antrenman değeri o bölümdeki bütün soru türlerinin ortalamasıdır (hiç sorulmamış tür 0): yüzde, her türe düzenli doğru cevapla artar.
const utype = key => key.split(":")[0].replace(/\d+$/, "");
const SEC_TYPES = {};
const secTypes = id => SEC_TYPES[id] || (SEC_TYPES[id] = [...new Set(LES.filter(L => L.g === id).flatMap(lessonUnits).map(u => utype(u.key)).filter(t => t !== "dn"))]);
const catOfRule = r => RULE[r] && LIDX[RULE[r].ders] !== undefined ? LES[LIDX[RULE[r].ders]].g : null;
// Ustalık motoru (src/mastery.js, Tilmiz ailesi ortak modülü): her soru birimi (ders birimi anahtarı) S.m'de Leitner kutusunda izlenir.
// Bir konu üç ayrı günde doğru bilinince “öğrenildi”; oturumda doğru bilinen yeniden sorulmaz; tekrar zamanı gelince yeniden gelir.
const MS = Mastery.create(() => S.m);
const mkey = (q, u) => q.mk || (u ? "u:" + u.key : null);
const lessonKeys = L => [...new Set(lessonUnits(L).map(u => "u:" + u.key))];
// Pratik: yalnızca bitirilen derslerin birimleri; tekrar zamanı gelen ya da yeni birim yoksa “Bugünlük yeter”
const practiceUnits = () => { const seen = new Set(), out = []; for (const L of LES) if (earnedL(L)) for (const u of lessonUnits(L)) if (!seen.has(u.key)) { seen.add(u.key); out.push(u); } return out; };
const dueUnits = pool => pool.filter(u => MS.weight("u:" + u.key) >= 2);
function practiceQ(pool) {
  const ready = dueUnits(pool); if (!ready.length) return null;
  const k = MS.pick(ready.map(u => "u:" + u.key), k => 1 + (S.err[(ready.find(u => "u:" + u.key === k) || {}).err] || 0) / 4);
  const u = k && ready.find(x => "u:" + x.key === k); if (!u) return null;
  const q = u.gen(); q.mk = "u:" + u.key; q.ut = utype(u.key); return q;
}
function noteMastery(cat, type, ok) { if (!cat || !type) return; const k = cat + "|" + type, m = S.ms[k] || 0; S.ms[k] = Math.round((ok ? m + (1 - m) * 0.12 : m * 0.75) * 1000) / 1000; }
const trainPct = id => { const ks = [...new Set(LES.filter(L => L.g === id).flatMap(lessonKeys))]; return ks.length ? MS.summary(ks).pct : 0; };
const lesPct = id => { const ls = LES.filter(L => L.g === id); return ls.length ? Math.round(100 * ls.filter(passed).length / ls.length) : 0; };
const secPct = id => Math.round((lesPct(id) + trainPct(id)) / 2);
const allPct = () => Math.round(SECS.reduce((a, x) => a + secPct(x.id), 0) / SECS.length);
const secName = id => (SECS.find(x => x.id === id) || {}).t || "";
function noteResult(q, ok) { const k = q.letter || q.rule; if (!k) return; S.err[k] = Math.max(0, (S.err[k] || 0) + (ok ? -1 : 2)); if (!S.err[k]) delete S.err[k]; }

// ---------- soru motoru (Osmanlıca'daki gibi) ----------
// Ders kipi (units): birimler bitene kadar sorar; yanlış birim birkaç soru sonra yeniden gelir.
// Serbest kip (gen): antrenman; kullanıcı “Bitir” diyene kadar sürer.
// Doğru cevapta kısa bir “Doğru!” gösterilip sonraki soruya geçilir; yanlışta doğrusu gösterilir, “Devam” beklenir. “Önceki” ile geri bakılır.
let gq = null;
const AUTO_MS = 1000;
function startQuiz(o) {
  gq = Object.assign({ hist: [], peek: null, right: 0, wrong: 0, cur: null, v: view }, o);
  if (gq.units) gq.units.forEach(u => Object.assign(u, { st: 0, wait: 0, done: false, miss: 0 }));
  // T4: aynı dersin yarım kalan durumu (birim adımları, doğru/yanlış ve ekrandaki soru) varsa oradan devam
  const sq = S.q;
  if (gq.units && gq.qid && sq && sq.id === gq.qid && Date.now() - sq.t < 7 * 864e5) {
    for (const [k, st, wait, done, miss] of sq.u || []) { const u = gq.units.find(x => String(x.key) === String(k)); if (u) Object.assign(u, { st, wait, done: !!done, miss }); }
    gq.right = sq.r || 0; gq.wrong = sq.w || 0;
    const u = sq.c && gq.units.find(x => String(x.key) === String(sq.c.k));
    if (u && sq.c.q) { gq.cur = { q: sq.c.q, u, a: sq.c.a === undefined ? null : sq.c.a }; gq.lastU = u; render(); return; }
  }
  quizNext();
}
// Yarım kalan ders alıştırması kaydı (S.q): sayfa yenilenince ya da uygulama kapanıp açılınca aynı soruya dönülür
function quizPersist() {
  if (!gq || !gq.units || !gq.qid) return;
  const c = gq.cur; let cq = null; try { cq = c && c.u ? JSON.parse(JSON.stringify(c.q)) : null; } catch (e) {}
  S.q = { id: gq.qid, u: gq.units.map(u => [u.key, u.st, u.wait, u.done ? 1 : 0, u.miss]), r: gq.right, w: gq.wrong, t: Date.now(), c: cq ? { k: c.u.key, q: cq, a: c.a } : null };
  save();
}
function pickUnit() {
  const open = gq.units.filter(u => !u.done); if (!open.length) return null;
  let c = open.filter(u => u.wait <= 0 && u !== gq.lastU); if (!c.length) c = open.filter(u => u !== gq.lastU); if (!c.length) c = open;
  return pickW(c, u => 1 + u.miss);
}
function quizNext() {
  if (!gq) return;
  if (gq.cur) { gq.hist.push(gq.cur); if (gq.hist.length > 40) gq.hist.shift(); }
  gq.peek = null;
  if (gq.units) { gq.units.forEach(u => u.wait--); const u = pickUnit(); if (!u) return quizEnd(); gq.lastU = u; gq.cur = { q: u.gen(), u, a: null }; }
  else { const q = gq.gen(); if (!q) { gq.enough = 1; return quizEnd(); } gq.cur = { q, a: null }; }
  quizPersist(); render(); window.scrollTo(0, 0);
}
const unitsDone = () => gq.units.filter(u => u.done).length;
function tapHtml(q, a) {
  const an = anOf(q.ref), tg = new Set(q.targets);
  return `<div class="tapw ar${a !== null ? " done" : ""}" lang="ar">${q.ws.map(w => an.words[w].cl.map((c, ci) => { const k = w + ":" + ci; let cls = "tk"; if (a !== null) { if (k === a) cls += tg.has(k) ? " ok" : " no"; else if (tg.has(k) && !tg.has(a)) cls += " ans"; } return `<span class="${cls}" data-tap="${k}">${c.s}</span>`; }).join("")).join(" ")}</div>`;
}
function wordHtml(q, a) {
  const an = anOf(q.ref), tg = new Set(q.targets.map(String));
  return `<div class="bulw ar${a !== null ? " done" : ""}" lang="ar">${an.words.map((w, wi) => { const k = String(wi); let cls = "twd"; if (a !== null) { if (k === a) cls += tg.has(k) ? " ok" : " no"; else if (tg.has(k)) cls += " ans"; } return `<span class="${cls}" data-tw="${wi}">${w.t}</span>` + w.mk.map(m => ` <span class="mk">${m}</span>`).join(""); }).join(" ")}</div>`;
}
function qCard(q, a) {
  let big;
  if (q.kind === "tap") big = tapHtml(q, a) + `<div class="taph">Harfe dokun</div>`;
  else if (q.kind === "word") big = wordHtml(q, a) + `<div class="taph">Kelimeye dokun</div>`;
  else if (q.show && q.ref && !/^<span class="mk">/.test(q.show) && q.show.length > 1) big = `<div class="ayah ar" lang="ar">${q.show}</div>`;
  else if (q.show) big = `<div class="big ar" lang="ar">${q.show}</div>`;
  else big = `<div class="trbig">${esc(q.q)}</div>`;
  const meta = (q.ref ? `<div class="ref">${esc(refName(q.ref))}</div>` : "") + (q.ctx ? `<div class="ctx">${esc(q.ctx)}</div>` : "") + (q.audio ? `<div class="row">${q.audio.map((k, i) => `<button class="btn" data-ses="${esc(k)}">🔊 ${i + 1}. okuyuş</button>`).join("")}</div>` : "");
  return `<section class="tile card qcard"><span class="badge">${q.show || q.kind === "tap" || q.kind === "word" ? esc(q.q) : "Soru"}</span>${big}${meta}</section>`;
}
function qOpts(q, a) {
  if (q.kind === "tap" || q.kind === "word") return "";
  return `<div class="opts${q.long || q.opts.some(o => o.h.length > 34) ? " one" : ""}">${q.opts.map((o, k) => { let c = ""; if (a !== null) c = o.ok ? "ok" : k === a ? "no" : "dim"; return `<button class="${c}" data-qo="${k}" ${a !== null ? "disabled" : ""}>${o.h.startsWith("<") ? o.h : arWrap(esc(o.h))}</button>`; }).join("")}</div>`;
}
// Sorunun hâfız sesi: harf kaydı varsa o, yoksa sorunun ayeti. Ses varken doğru cevapta kendiliğinden geçilmez (dinleme fırsatı).
const qSes = q => { if (q.sesKey && SES.has(q.sesKey)) return q.sesKey; if (!q.ref) return ""; const ws = q.wk || (q.kind === "tap" && q.ws); return ws ? wordKey(q.ref, Math.min(...ws), Math.max(...ws)) : SES.has("ayet:" + q.ref) ? "ayet:" + q.ref : ""; };
const isOk = (q, a) => q.kind === "tap" ? a !== -1 && q.targets.includes(a) : q.kind === "word" ? a !== -1 && q.targets.map(String).includes(String(a)) : a >= 0 && q.opts[a].ok;
function quizView() {
  const peek = gq.peek !== null, c = peek ? gq.hist[gq.peek] : gq.cur, q = c.q, a = c.a;
  const prog = gq.units ? unitsDone() / gq.units.length + gq.units.reduce((s, u) => s + (u.done ? 0 : Math.min(u.st, NEED - 1) / NEED), 0) / gq.units.length : 0;
  let h = `<div class="top"><button class="linkbtn" id="qBack">← ${esc(gq.backLabel || "Geri")}</button><span class="streak">${gq.units ? `${unitsDone()}/${gq.units.length} öğrenildi` : ""}</span></div>
    <h2>${esc(gq.title)}</h2>${gq.units ? `<div class="meter"><i style="width:${Math.round(100 * prog)}%"></i></div>` : ""}`;
  if (peek) h += `<p class="note mut peekn">Önceki soru (${gq.hist.length - gq.peek} soru önce)</p>`;
  h += qCard(q, a) + qOpts(q, a);
  if (a !== null) {
    const ok = isOk(q, a), right = q.kind === "tap" || q.kind === "word" ? "" : q.opts.find(o => o.ok).h;
    const fbIn = `${ok || q.kind === "tap" || q.kind === "word" ? "" : `<div class="m">Doğrusu: ${right.startsWith("<") ? right : arWrap(esc(right))}</div>`}${!ok && q.kind === "tap" ? `<div class="m">Doğru harf yeşil çerçeveyle gösterildi.</div>` : ""}${!ok && q.kind === "word" ? `<div class="m">Doğru kelime(ler) yeşil çerçeveyle gösterildi.</div>` : ""}${q.info && !ok ? `<div class="t">${arWrap(esc(q.info))}</div>` : ""}${q.ex ? `<div class="t exq">${q.ex}</div>` : ""}`;
    if (fbIn.trim()) h += `<div class="fb" role="status">${fbIn}</div>`;
  }
  const canPrev = peek ? gq.peek > 0 : gq.hist.length > 0;
  h += `<div class="row qnav">${canPrev ? `<button class="btn" id="qPrev">‹ Önceki</button>` : ""}`;
  if (peek) h += `<button class="btn primary" id="qFwd">${gq.peek < gq.hist.length - 1 ? "Sonraki ›" : "Soruya dön ›"}</button>`;
  else if (a !== null) h += `${qSes(q) ? sesBtn(qSes(q)) : ""}<button class="btn primary" id="qNext">Devam</button>`;
  h += `</div>`;
  if (!peek && a === null) h += `<div class="links"><button class="linkbtn" id="qDunno">Bilmiyorum</button>${gq.units ? "" : `<button class="linkbtn" id="qEnd">Bitir</button>`}</div>`;
  else if (!peek && !gq.units) h += `<div class="links"><button class="linkbtn" id="qEnd">Bitir</button></div>`;
  app.innerHTML = h;
  $("#qBack").onclick = () => { const b = gq.back; gq = null; b ? b() : render(); };
  const pv = $("#qPrev"); if (pv) pv.onclick = () => { gq.peek = peek ? gq.peek - 1 : gq.hist.length - 1; render(); };
  const fw = $("#qFwd"); if (fw) fw.onclick = () => { gq.peek = gq.peek < gq.hist.length - 1 ? gq.peek + 1 : null; render(); };
  const nx = $("#qNext"); if (nx) nx.onclick = quizNext;
  const en = $("#qEnd"); if (en) en.onclick = quizEnd;
  if (peek) return;
  const answer = k => {
    const cur = gq.cur; cur.a = k; const ok = isOk(q, k);
    if (ok) gq.right++; else gq.wrong++;
    noteMastery(gq.cat || catOfRule(q.rule), q.ut || (cur.u && utype(cur.u.key)) || gq.ut, ok);
    const mk = mkey(q, cur.u); if (mk) MS.answer(mk, ok);
    if (k !== -1) fx(ok); buzz(ok); noteResult(q, ok);
    tick(ok);
    if (gq.id) { const o = S.pr[gq.id] = S.pr[gq.id] || { r: 0, w: 0 }; o[ok ? "r" : "w"]++; }
    if (cur.u) { const u = cur.u; if (ok) { u.st++; if (u.st >= NEED) u.done = true; } else { u.st = 0; u.wait = 2; u.miss++; } }
    quizPersist(); save(); checkBadges(); render();
    if (ok && !q.audio && !qSes(q)) setTimeout(() => { if (gq && gq.cur === cur && gq.peek === null) quizNext(); }, AUTO_MS);
    if (!ok || q.audio) { const n = $("#qNext"); if (n) n.focus({ preventScroll: true }); }
  };
  app.querySelectorAll("[data-qo]").forEach(b => b.onclick = () => answer(+b.dataset.qo));
  if (q.kind === "tap" && a === null) app.querySelectorAll("[data-tap]").forEach(b => b.onclick = () => answer(b.dataset.tap));
  if (q.kind === "word" && a === null) app.querySelectorAll("[data-tw]").forEach(b => b.onclick = () => answer(b.dataset.tw));
  const dn = $("#qDunno"); if (dn) dn.onclick = () => answer(-1);
}
function quizEnd() {
  const g = gq; if (!g) return;
  if (g.qid && S.q && S.q.id === g.qid) { delete S.q; save(); } // ders bitti ya da sonuç gösterildi: yarım kayıt kalkar
  const total = g.right + g.wrong, full = !g.units || g.units.every(u => u.done), res = g.onDone ? g.onDone(full) : null;
  gq = null; checkBadges();
  const good = total && g.right >= total * 0.75;
  if (g.enough) { // Pratik: tekrar zamanı gelen ya da yeni konu kalmadı
    app.innerHTML = `<section class="tile done"><div class="ar" lang="ar">أَحْسَنْتَ</div><p><b>Bugünlük yeter.</b></p><p>${total ? `${total} soru çalıştın. ` : ""}Bitirdiğin derslerdeki konuların hepsini bugün çalıştın; sıradaki tekrarlar önümüzdeki günlerde gelecek.${nextLesson() >= 0 ? " İstersen yeni bir derse geçebilirsin." : ""}</p></section>
      <div class="row"><button class="btn" id="rBack">${esc(g.backLabel || "Geri")}</button>${nextLesson() >= 0 ? `<button class="btn primary" id="rLes">Sıradaki ders</button>` : ""}</div>`;
    $("#rBack").onclick = () => { g.back ? g.back() : render(); };
    const rl = $("#rLes"); if (rl) rl.onclick = () => goLesson(nextLesson());
    return;
  }
  app.innerHTML = `<section class="tile done"><div class="ar" lang="ar">${full && (g.units || good) ? "أَحْسَنْتَ" : "صَبْرًا"}</div>
    <p>${esc(res || (good ? "Aferin!" : total ? "Biraz daha çalışınca olacak." : "Hiç soru cevaplamadın."))}</p></section>
    <div class="row"><button class="btn" id="rBack">${esc(g.backLabel || "Geri")}</button><button class="btn primary" id="rAgain">${g.units ? "Yeniden çalış" : "Devam et"}</button></div>${nudgeCard()}`;
  bindNudge(() => quizEndScreenNoop());
  $("#rBack").onclick = () => { g.back ? g.back() : render(); };
  $("#rAgain").onclick = () => startQuiz(Object.assign({}, g, { units: g.again ? g.again() : g.units, hist: [], cur: null, right: 0, wrong: 0, lastU: null }));
  if (typeof reviewNative === "function") reviewNative();
}
const quizEndScreenNoop = () => { const n = $(".nudge"); if (n) n.remove(); };

// ---------- görünümler ----------
let view = "dersler";
let lv = { mode: "list" }; // Dersler
let av = { mode: "hub" }; // Antrenman
const hdr = `<span class="hdi"><button class="ib" data-hd="sozluk" aria-label="Tecvid sözlüğü" title="Tecvid sözlüğü"><span aria-hidden="true">📖</span></button><button class="ib" data-hd="ayarlar" aria-label="Ayarlar">⚙</button></span>`;
const streakTxt = () => { const st = streakNow(); return st ? "🔥 " + st + " gün" : ""; };

// Dersler: tek yol, sırayla; beş bölüm
function goLesson(k) { lv = { mode: "les", k, step: 0 }; gq = null; if (view !== "dersler") nav("dersler"); else { render(); window.scrollTo(0, 0); } }
const lsecOpen = new Set(); let lsecTouched = false; // Dersler: açık bölümler (ilk açılışta sıradaki dersin bölümü açık)
function lessonsView() {
  if (gq) return quizView();
  if (lv.mode === "les") return lessonPage(lv.k);
  const nk = nextLesson(), np = LES.filter(passed).length, fresh = !S.welcomed && !Object.keys(S.les).length;
  let h = `<div class="top"><div class="brand"><span class="ar" lang="ar">۞</span>{{APP_NAME}}</div><div class="streak">${streakTxt()}</div>${hdr}</div>`;
  if (fresh) h += `<section class="welcome askl"><b>Hoş geldin!</b><p>Burada Kur’an’ı tecvidle, yani her harfin hakkını vererek doğru okumayı öğreneceksin: harflerin doğru söylenişi, nûn ve mîm, uzatmalar, kalın ve ince okuma, durma ve başlama.</p>
    <div class="askq"><span class="ar" lang="ar">بِسْمِ</span><b>Nereden başlayalım? Bildiklerini işaretle.</b></div>
    <label class="chk"><input type="checkbox" id="wHarf"> <span><b>Harflerin okunuşunu biliyorum</b><small>Elifbâ’da harfleri geçip harekelerden başla</small></span></label>
    <label class="chk"><input type="checkbox" id="wKuran"> <span><b>Kur’an okumayı biliyorum</b><small>Harekeli okuyabiliyorum; doğrudan tecvide başla</small></span></label>
    <div class="askb"><button class="btn primary" id="wGo">Başla</button></div></section>`;
  else h += dayPlan(nk);
  h += recoveryCard();
  h += sesCard() || nudgeCard();
  for (const sec of SECS) {
    const ls = LES.map((L, k) => [L, k]).filter(([L]) => L.g === sec.id), open = lsecOpen.has(sec.id) || (!lsecTouched && nk >= 0 && LES[nk].g === sec.id);
    h += `<details class="fold lsec" data-ls="${sec.id}"${open ? " open" : ""}><summary><span class="fsum"><b>${esc(sec.t)}</b><small>${ls.length} ders</small></span></summary>${ls.map(([L, k]) => lesRow(L, k)).join("")}</details>`;
  }
  h += `<p class="note mut">${S.set.seq === false ? "Ders kilidi kapalı: bütün dersler açık. Ayarlar’dan yeniden açabilirsin." : "Dersler sırayla açılır. Bir dersi bitirmek için her soruyu art arda iki kez doğru cevapla; yanlış yaptığın soru biraz sonra yeniden gelir. Konuyu zaten biliyorsan kilitli derse dokunup açabilirsin."}</p>`;
  app.innerHTML = h;
  bindNudge(render); bindSesCard(); bindRecovery();
  app.querySelectorAll("details.lsec").forEach(d => d.addEventListener("toggle", () => { lsecTouched = true; if (d.open) lsecOpen.add(d.dataset.ls); else lsecOpen.delete(d.dataset.ls); }));
  const gt = $("#goTrain"); if (gt) gt.onclick = () => nav("antrenman");
  const gp = $("#goPrac"); if (gp) gp.onclick = startPractice;
  const wh = $("#wHarf"), wk = $("#wKuran"); if (wk) wk.onchange = () => { if (wk.checked) wh.checked = true; };
  const wg = $("#wGo"); if (wg) wg.onclick = () => { S.welcomed = 1; S.know = { harf: wh.checked ? 1 : 0, kuran: wk.checked ? 1 : 0 };
    if (wk.checked) { S.elf = "gec"; save(); return goLesson(FIRST_TJ); }
    S.elf = "ogren";
    if (wh.checked) { for (const L of LES.filter(L => /^Harfler \(/.test(L.t))) S.les[L.id] = { n: 0, ok: 1, skip: 1, at: dayStr() }; save(); return goLesson(LES.findIndex(L => isElf(L) && !passed(L))); }
    save(); goLesson(0); };
  app.querySelectorAll("[data-les]").forEach(b => b.onclick = () => {
    const k = +b.dataset.les, L = LES[k];
    if (!lesUnlocked(k)) {
      if (!confirm(`Önerilen: önce “${LES[k - 1].t}” dersini bitirmen.\n\nBu konuyu zaten biliyorsan “${L.t}” dersinin kilidini açabilirsin. Açılsın mı?`)) return;
      S.unl[L.id] = 1;
    }
    S.welcomed = 1; save(); goLesson(k);
  });
}
// Günün planı: ya ders ya tekrar. Tekrarlar birikince (≥ PLAN_DUE) önce tekrar; bugün yeterince tekrar yapıldıysa ya da birikmediyse ders.
// Aynı tekrarlarla sıkmaz: oturumda doğru bilinenler sayılmaz, bugün PLAN_DAY soru cevaplandıysa tekrar önerilmez.
const PLAN_DUE = 6, PLAN_DAY = 15;
function dayPlan(nk) {
  const due = dueUnits(practiceUnits()).filter(u => MS.seen("u:" + u.key)).length, today = (S.log[dayStr()] || {}).a || 0;
  const rev = due && (due >= PLAN_DUE || nk < 0) && today < PLAN_DAY;
  if (rev) return `<div class="nextc"><span>Bugünün planı · Tekrar</span><b>${due} konunun tekrar zamanı geldi</b><p>Kısa bir pratikle öğrendiklerini pekiştir; bildiğin konular sorulmaz.${nk >= 0 ? ` Sonra sıradaki ders: “${esc(LES[nk].t)}”.` : ""}</p><button class="btn" id="goPrac">Pratik yap</button></div>`;
  if (nk >= 0) return `<div class="nextc"><span>Bugünün planı · Ders · ${esc(SECS.find(s => s.id === LES[nk].g).t)}</span><b>${esc(LES[nk].t)}</b><p>${esc(lesDesc(LES[nk]))}</p><button class="btn" data-les="${nk}">${lesOf(LES[nk]) ? "Devam et" : "Başla"}</button>${due ? `<small class="pn">${due} konu tekrar bekliyor</small>` : ""}</div>`;
  return `<div class="nextc"><span>Bugünün planı</span><b>${today ? "Bugünlük yeter" : "Bütün dersler bitti"}</b><p>${today ? "Bugünkü tekrarlarını yaptın. Yarın yeni tekrarlar gelecek; istersen Kur’an’dan oku." : "Aferin! Tekrar zamanı gelen konu yok; Kur’an’dan okuyarak pekiştirebilirsin."}</p><button class="btn" id="goTrain">Pratiğe git</button></div>`;
}
const startPractice = () => { const m = TR_MODES.find(x => x.id === "pratik"); av = { mode: "hub" }; if (view !== "antrenman") nav("antrenman"); startQuiz({ id: m.id, title: m.t, gen: m.gen(), backLabel: "Pratik", back: () => { av = { mode: "hub" }; render(); } }); };
const lesDesc = L => L.adim[0].replace(/<[^>]*>/g, "").replace(/\[\[[^|]*\|([^\]]+)\]\]/g, "$1").slice(0, 110) + (L.adim[0].length > 110 ? "…" : "");
const LES_ICON = { e1: "ا ب ت", e2: "د ر س", e3: "ط ع ق", e4: "م ن ه", e5: "بـ ـبـ ـب", e6: "بَ بِ بُ", e7: "بْ بّ", e8: "بً بٍ بٌ", e9: "بَا بُو بِي", h1: "ع ح", h2: "ق ص", h3: "ط ظ", h4: "نّ", nun1: "نْ", nun2: "مَن يَ", nun3: "نۢب", nun4: "مِن شَ", mim: "مْ", gunne: "قُل رَّ", med1: "ـَا", med2: "جَآءَ", med3: "ـآ", med4: "هُۥ", kalkale: "قْ", lam: "ٱلْ", ra: "رَ", celal: "ٱللَّه", vakif: "ـْ", isaret: "ۚ", ibtida: "ٱ" };
function lesRow(L, k) {
  const s = lesOf(L), open = lesUnlocked(k), ok = passed(L);
  const sub = !open ? "🔒 Önceki dersi bitir" : ok ? "Tamamlandı" : s ? "Başlandı" : "Başlanmadı";
  return `<button class="hub${open ? "" : " locked"}${ok ? " passed" : ""}" data-les="${k}"><span class="ar" lang="ar">${esc(LES_ICON[L.id] || "۞")}</span><span><strong>${ok ? "✓ " : ""}${esc(L.t)}</strong><span>${esc(sub)}</span></span></button>`;
}
function stepHtml(s) {
  const m = s.match(/^@vakif:(\w+)$/);
  if (m) return VKF[m[1]].map(x => `<div class="vk"><span class="ar mk" lang="ar">${x.s}</span><span><b>${esc(x.ad)}</b>: ${esc(x.m)}</span></div>`).join("");
  return `<p>${rich(s)}</p>`;
}
function lessonPage(k) {
  const L = LES[k], steps = L.adim.length, i = Math.min(lv.step, steps - 1), rules = KR.filter(r => r.ders === L.id);
  const body = stepHtml(L.adim[i]) + (i === steps - 1 && rules.length ? `<div class="box"><h3>Özet</h3>${rules.map(r => `<p>${rich(esc(r.kisa))}</p>`).join("")}</div>` : "");
  app.innerHTML = `<div class="top"><button class="linkbtn" id="lBack">← Dersler</button><span class="streak">${i + 1}/${steps}</span></div>
    <h2>${esc(L.t)}</h2><div class="stepbar">${Array.from({ length: steps }, (_, j) => `<i class="${j <= i ? "on" : ""}"></i>`).join("")}</div>
    <section class="lesson step">${body}</section>
    <div class="row">${i > 0 ? `<button class="btn" id="lPrev">Geri</button>` : ""}${i < steps - 1 ? `<button class="btn primary" id="lNext">İleri</button>` : `<button class="btn primary" id="lQuiz">Alıştırmaya başla</button>`}</div>
    ${i < steps - 1 ? `<div class="links"><button class="linkbtn" id="lSkip">Doğrudan alıştırmaya geç</button></div>` : ""}`;
  $("#lBack").onclick = () => { lv = { mode: "list" }; render(); };
  const pr = $("#lPrev"); if (pr) pr.onclick = () => { lv.step = i - 1; render(); window.scrollTo(0, 0); };
  const nx = $("#lNext"); if (nx) nx.onclick = () => { lv.step = i + 1; render(); window.scrollTo(0, 0); };
  const quiz = () => {
    if (!lesOf(L)) { S.les[L.id] = { n: 0 }; save(); }
    startQuiz({ title: L.t, qid: "L:" + L.id, cat: L.g, units: lessonUnits(L), again: () => lessonUnits(L), backLabel: "Dersler", back: () => { lv = { mode: "list" }; render(); },
      onDone: full => { if (!full) return "Ders yarıda kaldı. Kaldığın yerden yeniden başlayabilirsin."; const first = lesDone(L), nk = nextLesson(); if (!gq.wrong) { S.pf[L.id] = 1; save(); } return (first ? "Dersi bitirdin!" : "Ders pekişti.") + (nk >= 0 && first ? ` Sıradaki ders açıldı: “${LES[nk].t}”.` : ""); } });
  };
  const q = $("#lQuiz"); if (q) q.onclick = quiz;
  const sk = $("#lSkip"); if (sk) sk.onclick = quiz;
  if (lv.resume) { lv.resume = 0; return quiz(); } // T4: sayfa yenilenince yarım kalan alıştırmaya dön
}

// ---------- Antrenman ----------
function goTrain(p) { av = p; gq = null; if (view !== "antrenman") nav("antrenman"); else { render(); window.scrollTo(0, 0); } }
const openLessons = () => LES.filter(lesOpen);
const TG = r => (RULE[r].grup === "nun" || RULE[r].grup === "mim") ? "nm" : RULE[r].grup === "med" ? "med" : r.startsWith("kalkale") ? "klk" : "lr";
// Kuralı bul: kural adı soran tek yer (yan etkinlik)
function kuralQ(e) { const R = RULE[e.r]; return { rule: e.r, ref: e.ref, wk: [Math.min(...e.pos.map(p => p[0])), Math.max(...e.pos.map(p => p[0]))], q: "İşaretli yerde hangi tecvid kuralı var?", show: hlHtml(e.ref, e.pos), opts: opts4(R.ad, shuffle(R.sec.map(x => RULE[x].ad))), info: R.kisa }; }
const TR_MODES = [
  { id: "pratik", t: "Pratik", d: "Bitirdiğin derslerden okuma soruları; bildiğin konular sorulmaz, tekrar zamanı gelenler gelir", g: "۞", ok: () => LES.some(L => passed(L) && !skipped(L)), gen: () => { const p = practiceUnits(); return () => practiceQ(p); } },
  { id: "renkli", t: "Kur’an’dan oku", d: "Kurallar renkli; bir kelimeye dokun, kuralını gör ve dinle", g: "بِسْمِ", ok: () => true, open: () => goTrain({ mode: "suras" }) },
  { id: "kural", t: "Kuralı bul", d: "Ayetteki işaretli yerde hangi kural var? (kural adlarıyla)", g: "؟", ut: "kural", ok: () => EXAMPLES.some(e => lesOpen(LES[LIDX[e.L]])), gen: () => { const pool = EXAMPLES.filter(e => lesOpen(LES[LIDX[e.L]])); return () => { const e = pick1(pool); return (Math.random() < 0.5 && bulKuralQ(e.r)) || kuralQ(e); }; } },
  { id: "vakif", t: "Durak işaretleri", d: "Mushaftaki işaretleri görünce ne yaparsın?", g: "ۚ ۖ", cat: "vakif", ut: "vk", ok: () => lesOpen(LES[LIDX.isaret]), gen: () => () => { const set = pick1(["medine", "medine", "turkiye"]); return vakifQ(set, pick1(VKF[set])); } },
];
function trainView() {
  if (gq) return quizView();
  if (av.mode === "suras") return surasView();
  if (av.mode === "read") return readView();
  let h = `<h2>Pratik${hdr}</h2>` + sesCard();
  h += TR_MODES.map((m, k) => { const ok = m.ok(); return `<button class="hub" data-tm="${k}" ${ok ? "" : "disabled"}><span class="ar" lang="ar">${esc(m.g)}</span><span><strong>${esc(m.t)}</strong><span>${esc(ok ? m.d : m.id === "pratik" ? "Bir dersi bitirince açılır" : "Bu bölümden bir ders açınca açılır")}</span></span></button>`; }).join("");
  h += `<p class="note mut">Pratikte yalnızca bitirdiğin derslerden sorular gelir. Bir konuyu üç ayrı günde doğru bilince öğrenilmiş sayılır ve seyrek sorulur; zorlandıkların daha sık gelir. İlerlemen Gelişim’de.</p>`;
  app.innerHTML = h; bindSesCard();
  app.querySelectorAll("[data-tm]").forEach(b => b.onclick = () => {
    const m = TR_MODES[+b.dataset.tm];
    if (m.open) return m.open();
    startQuiz({ id: m.id, cat: m.cat, ut: m.ut, title: m.t, gen: m.gen(), backLabel: "Pratik", back: () => { av = { mode: "hub" }; render(); } });
  });
}
// Renkli okuma: kurallara göre renklendirilmiş metin; kelimeye dokununca o kelimedeki kurallar
const RCLS = { izhar: "izh", izhar_s: "izh", lam_kamer: "izh", idgam_g: "gun", ihfa: "gun", ihfa_s: "gun", gunne: "gun", idgam_mim: "gun", iklab: "ikl",
  idgam_bg: "idg", idgam_misl: "idg", idgam_mutecanis: "idg", idgam_mutekarib: "idg", lam_sems: "idg", med_lazim: "mlz", med_muttasil: "mvc", med_munfasil: "mvc", med_sila_t: "mvc",
  med_ariz: "mcz", med_lin: "mcz", med_tabii: "mtb", med_bedel: "mtb", med_ivaz: "mtb", med_sila_k: "mtb", kalkale_s: "klk", kalkale_k: "klk", ra_kalin: "kln", celal_kalin: "kln", ra_ince: "inc", celal_ince: "inc" };
const TG_ORDER = ["nm", "klk", "med", "lr"];
const TG_NAME = { nm: "Nûn ve mîm", med: "Medler", klk: "Kalkale", lr: "Lâm, râ" };
function ayahHtml(an, cls, wordAttr) {
  const lead = an.lead.map(m => `<span class="mk">${m}</span> `).join("");
  return lead + an.words.map((w, wi) => {
    let h = "", run = "", runC = null;
    const flush = () => { if (run) h += runC ? `<span class="${runC}">${run}</span>` : run; run = ""; };
    w.cl.forEach((c, ci) => { const k = cls(wi, ci) || null; if (k !== runC) { flush(); runC = k; } run += c.s; });
    flush();
    return `<span class="w"${wordAttr ? wordAttr(wi) : ""}>${h}</span>` + w.mk.map(m => ` <span class="mk">${m}</span>`).join("");
  }).join(" ");
}
const clsOf = (an, tj) => { const m = {}; for (const r of an.rules) { const g = TG(r.r); if (!tj[g]) continue; for (const [w, c] of r.p) { const k = w + ":" + c, prev = m[k]; if (!prev || TG_ORDER.indexOf(g) < TG_ORDER.indexOf(TG(prev))) m[k] = r.r; } } return (w, c) => m[w + ":" + c] ? "tj-" + RCLS[m[w + ":" + c]] : ""; };
function surasView() {
  let h = `<div class="top"><button class="linkbtn" id="back">← Pratik</button></div><h2>Kur’an’dan oku</h2><p class="sub">Tecvid kuralları renkli. Bir kelimeye dokununca kuralı ve okunuşu açılır.</p>`;
  h += SURAS.map(s => `<button class="hub" data-s="${s}"><span class="ar" lang="ar">${s}</span><span><strong>${esc(Q.names[s])}${S.rd[s] ? " ✓" : ""}</strong><span>${Q.s[s].length} ayet</span></span></button>`).join("");
  app.innerHTML = h;
  $("#back").onclick = () => { av = { mode: "hub" }; render(); };
  app.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { av = { mode: "read", s: +b.dataset.s, sel: null }; render(); window.scrollTo(0, 0); });
}
function readView() {
  const s = av.s, tj = S.set.tj;
  if (!S.rd[s]) { S.rd[s] = dayStr(); logDay("rd", 1); markStudy(); save(); checkBadges(); }
  const ayahs = Q.s[s].map((t, k) => { const A = TJ.splitBasmala(s, k + 1, t); return { b: A.b, an: anOf(s + ":" + (k + 1)) }; });
  const sw = [["gun", "Ğunne, ihfâ, ğunneli idğâm"], ["ikl", "İklâb"], ["idg", "Okunmayan / katılan harf"], ["izh", "İzhâr"], ["mlz", "Lâzım med (6)"], ["mvc", "Muttasıl, munfasıl (4–5)"], ["mcz", "Ârız, lîn (2–6)"], ["mtb", "Tabîî, bedel, ıvaz (2)"], ["klk", "Kalkale"], ["kln", "Kalın râ, lâm"], ["inc", "İnce râ, lâm"]];
  const canListen = SES.has(`ayet:${s}:1`);
  let h = `<div class="top"><button class="linkbtn" id="back">← Sureler</button>${canListen ? `<button class="btn sm" id="play">${playing && playing.s === s ? "■ Durdur" : "▶ Dinle"}</button>` : ""}</div><h2>${esc(Q.names[s])} suresi</h2>
    <div class="legend" role="group" aria-label="Gösterilecek kurallar">${TG_ORDER.map(g => `<button class="chip${tj[g] ? " on" : ""}" data-tg="${g}" aria-pressed="${!!tj[g]}">${esc(TG_NAME[g])}</button>`).join("")}</div>
    <details class="box"><summary>Renklerin anlamı</summary><div class="legend">${sw.map(([c, t]) => `<span class="chip"><i style="background:var(--c-${c})"></i>${t}</span>`).join("")}</div></details>
    <div class="mushaf">`;
  ayahs.forEach((A, k) => {
    if (A.b) h += `<span class="ar bsm" lang="ar">${A.b}</span>`;
    h += `<span class="ar ay${playing && playing.s === s && playing.k === k ? " playing" : ""}" lang="ar" data-ay="${k}">${ayahHtml(A.an, clsOf(A.an, tj), wi => ` data-w="${k}:${wi}"`)}</span> <span class="an">﴿${(k + 1).toLocaleString("ar-EG")}﴾</span> `;
  });
  h += `</div>
    <p class="note mut">Renkler Tanzil metnindeki işaretlerden otomatik bulunur; ayet sonlarında durulduğu, ayet içinde durulmadığı varsayılır. Emin olunamayan yerler renklendirilmez.</p>`;
  app.innerHTML = h;
  $("#back").onclick = () => { stopPlay(); closeBubble(); av = { mode: "suras" }; render(); };
  const pl = $("#play"); if (pl) pl.onclick = () => { if (playing && playing.s === s) stopPlay(); else playSura(s, 0); };
  app.querySelectorAll("[data-tg]").forEach(b => b.onclick = () => { tj[b.dataset.tg] = !tj[b.dataset.tg]; save(); render(); });
  // T5: kelimeler klavyeyle de seçilir (Enter/boşluk açar, Escape kapatır ve odağı kelimeye geri verir)
  app.querySelectorAll("[data-w]").forEach(el => { const [k, wi] = el.dataset.w.split(":").map(Number); el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-label", `${Q.names[s]} ${k + 1}. ayet, ${wi + 1}. kelime`);
    el.onclick = e => { e.stopPropagation(); wordBubble(el, s, ayahs); };
    el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); wordBubble(el, s, ayahs); } }; });
}
// Kelime baloncuğu: dokunulan kelimenin hemen altında açılır; başka bir yere dokununca kapanır. En üstte “Dinle”.
let bubAt = null; // açık baloncuğun kelimesi: ekran boyutu değişince yeniden konumlanır (T6)
function closeBubble(focus) { const b = document.querySelector(".wbub"); if (b) b.remove(); const w = bubAt && bubAt.el; bubAt = null; app.querySelectorAll(".w.sel").forEach(x => x.classList.remove("sel")); if (focus && w && w.isConnected) w.focus(); }
addEventListener("keydown", e => { if (e.key === "Escape" && bubAt) closeBubble(true); });
addEventListener("resize", () => { if (bubAt && bubAt.el.isConnected) wordBubble(bubAt.el, bubAt.s, bubAt.ayahs); });
function wordBubble(el, s, ayahs) {
  closeBubble();
  const [k, wi] = el.dataset.w.split(":").map(Number), A = ayahs[k], ref = s + ":" + (k + 1), here = A.an.rules.filter(r => r.p.some(p => p[0] === wi)), uniq = [...new Set(here.map(r => r.r))];
  // T3: her kuralın bu kelimedeki harfleri ayrı ayrı gösterilir (ör. وَلَا ٱلضَّآلِّينَ: lâzım med ض'den sonraki elifte, ârız med لّ'den sonraki yâda)
  const at = r => { const on = new Set(here.filter(x => x.r === r).flatMap(x => x.p).filter(p => p[0] === wi).map(p => p[1])); return A.an.words[wi].cl.map((c, ci) => on.has(ci) ? `<u class="rmk">${c.s}</u>` : c.s).join(""); };
  const key = wordKey(ref, wi, wi);
  el.classList.add("sel");
  const b = document.createElement("div"); b.className = "wbub"; b.setAttribute("role", "dialog");
  b.innerHTML = `${key ? `<button class="listen" data-ses="${esc(key)}">🔊 Dinle</button>` : ""}<div class="ar" lang="ar">${A.an.words[wi].t}</div><div class="mut">${esc(refName(ref))}</div>${uniq.length ? `<ul>${uniq.map(r => `<li><i class="dot" style="background:var(--c-${RCLS[r]})"></i><b>${esc(RULE[r].ad)}</b>${uniq.length > 1 ? ` <span class="ar rw" lang="ar">${at(r)}</span>` : ""}: ${rich(esc(RULE[r].kisa))}</li>`).join("")}</ul>` : `<p class="mut">Bu kelimede renklendirilen bir kural yok.</p>`}`;
  document.body.appendChild(b); bubAt = { el, s, ayahs };
  const r = el.getBoundingClientRect(), w = Math.min(320, innerWidth - 16), left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  Object.assign(b.style, { width: w + "px", left: left + scrollX + "px", top: r.bottom + scrollY + 6 + "px" });
  b.style.setProperty("--ax", Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left)) + "px");
  const br = b.getBoundingClientRect(); if (br.bottom > innerHeight - 70) b.scrollIntoView({ block: "nearest", behavior: "smooth" });
  b.addEventListener("click", e => { e.stopPropagation(); const sb = e.target.closest("[data-ses]"); if (sb) SES.play(sb.dataset.ses); });
}
document.addEventListener("click", e => { if (!e.target.closest(".wbub")) closeBubble(); });
// Sureyi ayet ayet dinleme: okunan ayet vurgulanır (besmele, Fâtiha dışında ilk ayetten önce)
let playing = null;
function markPlaying() { app.querySelectorAll(".ay.playing").forEach(x => x.classList.remove("playing")); if (!playing) return; const el = app.querySelector(`[data-ay="${playing.k}"]`); if (el) { el.classList.add("playing"); el.scrollIntoView({ block: "center", behavior: "smooth" }); } const b = $("#play"); if (b) b.textContent = "■ Durdur"; }
function stopPlay() { playing = null; SES.stop(); markPlaying(); const b = $("#play"); if (b) b.textContent = "▶ Dinle"; }
async function playSura(s, k) {
  const tok = playing = { s, k };
  if (k === 0 && s !== 1 && SES.has("besmele")) { markPlaying(); await SES.play("besmele", true); if (playing !== tok) return; }
  for (let i = k; i < Q.s[s].length; i++) {
    if (playing !== tok) return;
    tok.k = i; markPlaying();
    const ok = await SES.play(`ayet:${s}:${i + 1}`, true);
    if (!ok || playing !== tok) return;
  }
  if (playing === tok) stopPlay();
}

const studyDays = () => Object.values(S.log).filter(e => (e.a || 0) + (e.L || 0) + (e.rd || 0) > 0).length;
const todayC = () => (S.log[dayStr()] || {}).c || 0;
// Aylık çalışma takvimi (Osmanlıca'daki gibi): renk o günün doğru cevap sayısına göre koyulaşır
let calM = null;
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const dayLv = e => { const c = e.c || 0, any = c + (e.a || 0) + (e.L || 0) + (e.rd || 0); return !any ? 0 : c >= 50 ? 3 : c >= 20 ? 2 : 1; };
function calSummary() {
  const ym = dayStr().slice(0, 7), act = Object.keys(S.log).filter(k => k.startsWith(ym) && dayLv(S.log[k])).length;
  const w7 = [...Array(7).keys()].map(i => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return dayLv(S.log[dayStr(d)] || {}); });
  return `<b>Çalışma takvimi</b><small>${MONTHS[new Date().getMonth()]} ayında <span class="hn">${act} gün</span> çalıştın${streakNow() ? ` · 🔥 ${streakNow()} gün seri` : ""}</small><span class="wk7" aria-label="Son 7 gün">${w7.map(l => `<i class="l${l}"></i>`).join("")}</span>`;
}
function calBlock() {
  const now = new Date(), [y, m] = calM || [now.getFullYear(), now.getMonth()], days = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7, today = dayStr();
  let act = 0, cor = 0, les = 0, cells = "";
  for (let i = 0; i < lead; i++) cells += `<i class="cd pad"></i>`;
  for (let d = 1; d <= days; d++) {
    const k = dayStr(new Date(y, m, d)), e = S.log[k] || {}, lv = dayLv(e);
    if (lv) act++; cor += e.c || 0; les += e.L || 0;
    cells += `<i class="cd l${lv}${k === today ? " today" : ""}${k > today ? " fut" : ""}" title="${d} ${MONTHS[m]}: ${e.c || 0} doğru">${d}</i>`;
  }
  const first = Object.keys(S.log).sort()[0], minKey = (first || today).slice(0, 7), key = `${y}-${String(m + 1).padStart(2, "0")}`;
  return `<div class="statsbox cal"><div class="sh"><b>${MONTHS[m]} ${y}</b><span class="calnav"><button class="linkbtn" data-cal="-1" ${key > minKey ? "" : "disabled"} aria-label="Önceki ay">‹</button><button class="linkbtn" data-cal="1" ${key < today.slice(0, 7) ? "" : "disabled"} aria-label="Sonraki ay">›</button></span></div>
    <div class="calgrid">${["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"].map(t => `<b>${t}</b>`).join("")}${cells}</div>
    <div class="sf"><span><b>${act}</b> gün çalıştın</span><span><b>${fmt(cor)}</b> soru bildin</span><span><b>${les}</b> ders bitti</span><span><b>${studyDays()}</b> toplam gün</span></div>
    <p class="note mut"><span class="key l1"><i></i>çalıştın</span> <span class="key l2"><i></i>20+ soru</span> <span class="key l3"><i></i>50+ soru</span></p></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-cal]"); if (!b || b.disabled) return;
  const now = new Date(), [y, m] = calM || [now.getFullYear(), now.getMonth()], d = new Date(y, m + +b.dataset.cal, 1);
  calM = [d.getFullYear(), d.getMonth()]; if (view === "gelisim") growth();
});
const folds = new Set();
const fold = (id, sum, body) => `<details class="fold" data-f="${id}"${folds.has(id) ? " open" : ""}><summary><span class="fsum">${sum}</span></summary>${body}</details>`;
const pctBar = p => `<div class="meter"><i style="width:${p}%"></i></div>`;
const secDone = id => LES.filter(L => L.g === id).every(passed);
const corrects = () => Object.values(S.pr).reduce((a, o) => a + (o.r || 0), 0);
const prR = id => (S.pr[id] || {}).r || 0;
const BADGE_CATS = [["ders", "Dersler"], ["antrenman", "Pratik"], ["duzen", "Düzen"], ["okuma", "Okuma ve sözlük"]];
const BADGES = [];
const badge = (id, i, t, d, cat, val, n = 1) => BADGES.push({ id, i, t, d, cat, val, n });
const tier = (cat, idf, i, title, desc, val, list) => list.forEach(n => badge(idf + n, i, title(n), desc(n), cat, val, n));
badge("ilk", "🌱", "İlk adım", "İlk dersi bitir", "ders", () => LES.filter(earnedL).length);
const SEC_BADGE = { elifba: ["ا", "Elifbâ"], harf: ["ع", "Mahreç ehli"], nunmim: ["نْ", "Ğunne ustası"], med: ["ـٓ", "Uzatmaları bilen"], kalin: ["قْ", "Kalın ve ince"], vakif: ["ۚ", "Durağını bilen"] };
for (const sec of SECS) badge("sec_" + sec.id, SEC_BADGE[sec.id][0], SEC_BADGE[sec.id][1], `“${sec.t}” bölümünü bitir`, "ders", () => +secDone(sec.id));
tier("ders", "L", "📗", n => n === LES.length ? "Bütün dersler" : n + " ders", n => n === LES.length ? "Bütün dersleri bitir" : n + " ders bitir", () => LES.filter(earnedL).length, [5, 10, 15, LES.length]);
tier("ders", "pf", "💎", n => n === 1 ? "Kusursuz" : n + " kusursuz ders", n => n === 1 ? "Bir dersi hiç yanlış yapmadan bitir" : n + " dersi hiç yanlış yapmadan bitir", () => Object.keys(S.pf).length, [1, 5, 10]);
tier("antrenman", "d", "🎯", n => fmt(n) + " doğru", n => "Toplam " + fmt(n) + " doğru cevap", corrects, [25, 100, 250, 500, 1000, 2500, 5000]);
tier("antrenman", "km", "🔀", n => fmt(n) + " bölüm sorusu", n => "Bölüm pratiklerinde " + fmt(n) + " doğru", () => prR("karisik") + SECS.reduce((a, x) => a + prR("sec_" + x.id), 0), [50, 250, 1000]);
for (const sec of SECS) badge("p_" + sec.id, "💯", sec.t + " %100", `“${sec.t}” bölümünde %100’e ulaş`, "antrenman", () => secPct(sec.id), 100);
tier("antrenman", "kb", "🔍", n => fmt(n) + " kural", n => "Kuralı bul’da " + fmt(n) + " doğru", () => prR("kural"), [25, 100, 500]);
tier("antrenman", "vk", "ۚ", n => fmt(n) + " durak", n => "Durak işaretlerinde " + fmt(n) + " doğru", () => prR("vakif"), [25, 100]);
tier("duzen", "s", "🔥", n => n + " gün seri", n => n + " gün üst üste çalış", () => streakNow(), [3, 7, 14, 30, 60, 100, 365]);
tier("duzen", "g", "🗓️", n => n + " çalışma günü", n => "Toplam " + n + " gün çalış", studyDays, [5, 10, 25, 50, 100]);
tier("okuma", "rd", "🎨", n => n === SURAS.length ? "Bütün sureler" : n === 1 ? "İlk sure" : n + " sure", n => "Kur’an’dan oku’da " + n + " sure aç", () => Object.keys(S.rd).length, [1, 5, 15, SURAS.length]);
tier("okuma", "sz", "📚", n => n === 1 ? "Kâmus" : n + " kez sözlük", n => n === 1 ? "Tecvid sözlüğünü aç" : "Sözlüğü " + n + " kez aç", () => S.dn || 0, [1, 10, 50]);
const BADGE_IDS = new Set(BADGES.map(b => b.id));
const badgeCount = () => Object.keys(S.bd).filter(id => BADGE_IDS.has(id)).length;
const THEMES = [["firuze", "Firuze", 0], ["zumrut", "Zümrüt", 5], ["lacivert", "Lacivert", 10], ["bordo", "Bordo", 16], ["mor", "Mor", 24], ["kehribar", "Kehribar", 32], ["altin", "Altın gece", 42]];
function checkBadges() {
  const before = badgeCount(), fresh = BADGES.filter(b => { if (S.bd[b.id]) return false; try { return b.val() >= b.n; } catch (e) { return false; } });
  if (!fresh.length) return 0;
  fresh.forEach(b => S.bd[b.id] = dayStr()); save();
  const th = THEMES.find(x => x[2] > before && x[2] <= badgeCount());
  toast((fresh.length === 1 ? `🏅 Yeni rozet: ${fresh[0].t}` : `🏅 ${fresh.length} yeni rozet`) + (th ? ` · 🎨 “${th[1]}” teması açıldı` : ""));
  return fresh.length;
}
function mosaic() {
  const n = BADGES.length, cols = 10, rows = Math.ceil(n / cols), cx = (cols - 1) / 2, cy = (rows - 1) / 2, got = badgeCount();
  const cells = [...Array(n).keys()].sort((a, b) => Math.hypot(a % cols - cx, Math.floor(a / cols) - cy) - Math.hypot(b % cols - cx, Math.floor(b / cols) - cy));
  const ring = i => { const d = Math.hypot(i % cols - cx, Math.floor(i / cols) - cy); return d < 1.6 ? "m1" : d < 3 ? "m2" : d < 4.4 ? "m3" : "m4"; };
  const star = "M0,-9 L2.6,-6.3 6.4,-6.4 6.3,-2.6 9,0 6.3,2.6 6.4,6.4 2.6,6.3 0,9 -2.6,6.3 -6.4,6.4 -6.3,2.6 -9,0 -6.3,-2.6 -6.4,-6.4 -2.6,-6.3Z";
  return `<svg class="mosaic" viewBox="0 0 ${cols * 20} ${rows * 20}" role="img" aria-label="Rozet mozaiği: ${got}/${n} karo">${cells.map((c, k) => `<path transform="translate(${(c % cols) * 20 + 10},${Math.floor(c / cols) * 20 + 10})" class="${k < got ? ring(c) : "m0"}" d="${star}"/>`).join("")}</svg>`;
}
function badgeOpen(id) {
  const b = BADGES.find(x => x.id === id); if (!b) return;
  const got = S.bd[b.id], v = Math.min(b.n, (() => { try { return b.val(); } catch (e) { return 0; } })());
  const d = got ? new Date(got + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "";
  const el = document.createElement("div"); el.className = "bmodal"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", b.t);
  el.innerHTML = `<div class="bcard${got ? " on" : ""}"><div class="bic">${got ? esc(b.i) : "🔒"}</div><b>${esc(b.t)}</b><p>${esc(b.d)}</p>
    ${got ? `<p class="bwhen">🏅 ${esc(d)} tarihinde kazandın</p>` : `<div class="meter"><i style="width:${Math.round(100 * v / b.n)}%"></i></div><p class="bwhen">${fmt(v)} / ${fmt(b.n)}</p>`}
    <button class="btn" id="bClose">Kapat</button></div>`;
  document.body.appendChild(el);
  const close = () => { el.classList.add("out"); setTimeout(() => el.remove(), 180); };
  el.onclick = e => { if (e.target === el || e.target.id === "bClose") close(); };
  el.querySelector("#bClose").focus({ preventScroll: true });
}
// Ortak Gelişim tablosu (src/progress.js): bölüm başına dersler (durum) ve pratikle oturma
const lessonState = (L, k) => passed(L) ? (skipped(L) ? "skip" : "done") : lesOf(L) ? "started" : lesUnlocked(k) ? "open" : "locked";
const progressSections = () => SECS.map(x => ({ id: x.id, title: x.t, lessons: LES.map((L, k) => [L, k]).filter(([L]) => L.g === x.id).map(([L, k]) => ({ id: L.id, title: L.t, state: lessonState(L, k), keys: lessonKeys(L) })) }));
function growth() {
  const np = LES.filter(passed).length, earned = badgeCount(), nxT = THEMES.find(x => x[2] > earned), acc = S.set.acc || "firuze", ov = Progress.overall(progressSections(), MS);
  app.innerHTML = `<h2>Gelişim${hdr}</h2>
    <div class="stats"><div class="stat"><b>${streakNow()}</b><span>gün seri</span></div><div class="stat"><b>${np}/${LES.length}</b><span>ders</span></div><div class="stat"><b>${ov ? ov.known : 0}</b><span>konu öğrenildi</span></div><div class="stat"><b>${earned}/${BADGES.length}</b><span>rozet</span></div></div>
    ${fold("cal", calSummary(), calBlock())}
    ${Progress.render(Progress.build(progressSections(), MS), { fold, esc })}
    <p class="note mut pgnote">Her başlıkta bitirdiğin dersler ve pratikle ne kadar oturduğu: bir konu üç ayrı günde doğru bilinince öğrenilmiş sayılır.</p>
    ${fold("rw", `<span class="rwrow"><span class="rwmini">${mosaic()}</span><span class="rwt"><b>Rozetler <span class="hn">${earned}/${BADGES.length}</span></b><small>${nxT ? `${nxT[2] - earned} rozet sonra “${nxT[1]}” teması` : "Bütün temalar açık"}</small></span></span>`,
      `<div class="rwbody"><div class="rwbig">${mosaic()}</div><p class="note mut">Her rozet mozaiğe bir karo ekler. Bir rozete dokunursan ayrıntısını görürsün.</p>
      <div class="sh"><b>Tema</b></div>
      <div class="themes">${THEMES.map(([id, t, need]) => { const open = earned >= need; return `<button data-acc="${id}" class="th th-${id}" aria-pressed="${acc === id}" ${open ? "" : "disabled"}><i></i>${t}${open ? "" : `<small>🔒 ${need}</small>`}</button>`; }).join("")}</div>
      ${BADGE_CATS.map(([c, t]) => { const list = BADGES.filter(b => b.cat === c); return `<div class="sh bcat"><b>${t}</b><span>${list.filter(b => S.bd[b.id]).length}/${list.length}</span></div><div class="badges">${list.map(b => `<button class="bdg${S.bd[b.id] ? " on" : ""}" data-bd="${b.id}"><span>${S.bd[b.id] ? esc(b.i) : "🔒"}</span><b>${esc(b.t)}</b></button>`).join("")}</div>`; }).join("")}</div>`)}`;
  app.querySelectorAll("[data-bd]").forEach(b => b.onclick = () => badgeOpen(b.dataset.bd));
  app.querySelectorAll("[data-acc]").forEach(b => b.onclick = () => { S.set.acc = b.dataset.acc; save(); applyTheme(); growth(); });
  app.querySelectorAll("details.fold").forEach(d => d.addEventListener("toggle", () => { if (d.open) folds.add(d.dataset.f); else folds.delete(d.dataset.f); }));
}

// ---------- Tecvid sözlüğü ----------
let dq = "";
const trKey = s => String(s).toLocaleLowerCase("tr").replace(/[âä]/g, "a").replace(/[îï]/g, "i").replace(/[ûü]/g, "u").replace(/[’'‘ʿ-]/g, "");
const arKey = s => String(s).replace(/[ً-ٰٟۖ-ۭـ]/g, "").replace(/[ٱأإآ]/g, "ا");
function dictView() {
  S.dn = (S.dn || 0) + 1; save(); checkBadges();
  app.innerHTML = `<div class="top"><button class="linkbtn" id="dBack">← Geri</button></div><h2>Tecvid sözlüğü <span class="ar" lang="ar">قَامُوس</span></h2>
    <p class="sub">Terimleri Türkçe ya da Arapça yazılışıyla ara.</p>
    <input id="dq" class="dq" type="search" placeholder="ör. ihfâ, ğunne, med" value="${esc(dq)}" autocomplete="off" spellcheck="false"><div id="dres" class="sozl"></div>`;
  const draw = () => {
    const q = dq.trim(), r = !q ? SOZ : /[؀-ۿ]/.test(q) ? SOZ.filter(t => arKey(t[1]).includes(arKey(q))) : SOZ.filter(t => trKey(t[0]).includes(trKey(q)) || trKey(t[2]).includes(trKey(q)));
    $("#dres").innerHTML = `<p class="note mut">${r.length} terim</p>` + r.map(t => `<div class="term"><h3>${esc(t[0])}<span class="ar" lang="ar">${t[1]}</span></h3><p>${arWrap(esc(t[2]))}</p>${t[3] ? `<p class="ex">${rich(t[3])}</p>` : ""}</div>`).join("");
  };
  $("#dq").oninput = e => { dq = e.target.value; draw(); };
  $("#dBack").onclick = () => { if (history.length > 1) history.back(); else nav("dersler"); };
  draw();
}

// ---------- Ayarlar ----------
const pills = (key, list) => `<div class="pills">${list.map(([v, t]) => `<button data-set="${key}" data-v="${v}" aria-pressed="${String(S.set[key]) === String(v)}">${t}</button>`).join("")}</div>`;
function exportText() { return JSON.stringify({ app: "tilmiz-tecvid", v: 2, at: new Date().toISOString(), S }); }
function importText(t) {
  let o; try { o = JSON.parse(t); } catch (e) { return "Dosya okunamadı: geçerli bir yedek değil."; }
  if (!o || o.app !== "tilmiz-tecvid" || !o.S || typeof o.S !== "object") return "Bu dosya Tilmiz Tecvid yedeği değil.";
  S = normalize(o.S); save(); applyTheme(); return null;
}
// ---------- Eski adresten ilerleme kurtarma (24 Aralık; yöntem Tilmiz Arapça'dan) ----------
// Uygulama mihenklabs.github.io/tilmiz-tecvid/ adresinden kendi kökenine taşındı; eski Play sürümünde Android yedeği yoktu. Düğme aynı sekmede eski adresteki
// kurtar.html'e gider; o sayfa kaydı tek kullanımlık anahtarla (AES-GCM) şifreleyip #geri-<paket> ile buraya döndürür. Eski kayıt silinmez.
const NEW_ORIGIN = "https://tilmiz-tecvid.github.io", OLD_RECOVERY = "https://mihenklabs.github.io/tilmiz-tecvid/kurtar.html";
const TRANSFER_KEY = KEY + "-aktarim-anahtari", TRANSFER_MS = 5 * 60000;
function recoveryCard(inSettings) {
  if (location.origin !== NEW_ORIGIN || (!inSettings && (!localEmpty() || S.nbReset))) return "";
  return `<section class="${inSettings ? "set" : "nudge"}" id="recCard">${inSettings ? "<h3>Eski ilerlemeni geri getir</h3>" : "<b>Güncellemeden sonra ilerlemen görünmüyor mu?</b>"}
    <p>Uygulamanın adresi değişti. Eski adresteki dersleri, yarım kalan soruyu ve Mushaf işaretlerini bu cihazdan getirebiliriz.${inSettings ? " Burada da ilerlemen varsa önce sana sorulur." : ""}</p>
    <div class="row"><button class="btn" id="recGo">Eski ilerlememi geri getir</button></div>${inSettings ? `<p class="note"><a href="kurtar.html">Saklanan kayıtları dosya olarak indir</a></p>` : ""}</section>`;
}
function recoveryURL() {
  const secret = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  localStorage.setItem(TRANSFER_KEY, JSON.stringify({ secret, t: Date.now() }));
  return OLD_RECOVERY + "#don-" + secret;
}
function bindRecovery() {
  const b = $("#recGo"); if (!b) return;
  b.onclick = () => { try { if (!crypto.subtle) throw 0; location.replace(recoveryURL()); } catch (e) { alert("Aktarım başlatılamadı. Ayarlar → Yedeği geri yükle ile dosyadan yükleyebilirsin."); } };
}
async function receiveTransfer(packet) {
  let raw;
  try {
    const p = JSON.parse(localStorage.getItem(TRANSFER_KEY)); localStorage.removeItem(TRANSFER_KEY); // anahtar tek kullanımlık
    if (!p || !(Date.now() - p.t < TRANSFER_MS)) return alert("Aktarımın süresi doldu. “Eski ilerlememi geri getir” düğmesine yeniden bas. Eski kaydın duruyor.");
    if (packet === "empty") return alert("Bu tarayıcıda eski kayıt bulunamadı.");
    const bytes = v => Uint8Array.from(atob(v), c => c.charCodeAt(0)), data = bytes(packet.replace(/-/g, "+").replace(/_/g, "/"));
    const aes = await crypto.subtle.importKey("raw", bytes(p.secret), "AES-GCM", false, ["decrypt"]);
    raw = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(0, 12) }, aes, data.slice(12)));
  } catch (e) { return alert("Aktarılan kayıt doğrulanamadı. Buradaki kayıt değişmedi, eski kaydın da duruyor."); }
  applyOldRecord(raw);
}
const recSummary = d => `${Object.values(d.les || {}).filter(x => x && x.ok).length} ders bitti, ${Object.keys(d.log || {}).length} gün çalışma, ${((d.mp || {}).bm || []).length} Mushaf işareti`;
function applyOldRecord(raw) {
  let next;
  try { const old = JSON.parse(raw); if (!hasLearning(old)) throw 0; next = normalize(old); } catch (e) { return alert("Eski kayıtta ilerleme bulunamadı ya da kayıt okunamadı. Buradaki kayıt değişmedi."); }
  if (!localEmpty() && !confirm(`İki kayıtta da ilerleme var.\n\nEski kayıt: ${recSummary(next)}\nBuradaki kayıt: ${recSummary(S)}\n\nEski kayıt buradakinin yerine geçsin mi? Kayıtlar birleştirilmez; buradakinin bir kopyası saklanır (Ayarlar → Saklanan kayıtları indir).`)) return;
  try {
    // Mevcut kaydın kopyası yazılmadan üstüne yazılmaz
    const cur = localEmpty() ? localStorage.getItem(KEY) : JSON.stringify(S), copy = KEY + "-aktarim-oncesi-" + Date.now();
    if (cur !== null) { localStorage.setItem(copy, cur); if (localStorage.getItem(copy) !== cur) throw 0; }
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) { return alert("Tarayıcı depolamasına yazılamadı. Buradaki kayıt değişmedi, eski kaydın da duruyor."); }
  S = next; gq = null; lv = { mode: "list" }; save(); try { natBackup(true); } catch (e) {}
  applyTheme(); nav("dersler"); resumeLesson(); toast("Eski ilerlemen geri getirildi.");
}
// Eski adresten dönüş: paket adres çubuğundan hemen silinir
function handleTransferReturn() {
  if (location.origin !== NEW_ORIGIN || top !== self || !location.hash.startsWith("#geri-")) return false;
  const packet = location.hash.slice(6); history.replaceState(null, "", location.pathname);
  receiveTransfer(packet); return true;
}
// Basılı tutunca çalışan düğme (yanlışlıkla basılmasın): doluş çubuğu ms boyunca dolar, erken bırakınca iptal. Klavyede Enter/boşluk basılı tutulur.
function holdButton(b, ms, done) {
  if (!b) return;
  let t0 = 0, raf = 0;
  const bar = b.querySelector(".holdbar"), set = p => { if (bar) bar.style.width = (p * 100) + "%"; };
  const stop = () => { cancelAnimationFrame(raf); t0 = 0; set(0); };
  const step = () => { const p = Math.min(1, (Date.now() - t0) / ms); set(p); if (p >= 1) { stop(); done(); } else raf = requestAnimationFrame(step); };
  const start = e => { if (t0) return; if (e) e.preventDefault(); t0 = Date.now(); raf = requestAnimationFrame(step); };
  b.addEventListener("pointerdown", start); ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, stop));
  b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") start(e); });
  b.addEventListener("keyup", e => { if (e.key === "Enter" || e.key === " ") stop(); });
  b.addEventListener("click", e => { e.preventDefault(); if (!t0) toast("Sıfırlamak için düğmeyi basılı tut."); });
  b.addEventListener("contextmenu", e => e.preventDefault());
}
function settings() {
  app.innerHTML = `<div class="top"><button class="linkbtn" id="setBack">← Geri</button></div><h2>Ayarlar</h2>
  <div class="set"><h3>Ders kilidi</h3><p>Açıkken dersler sırayla açılır. Kapatırsan bütün dersler açık olur. Tek bir dersi açmak için kilitli derse dokunman da yeter.</p>${pills("seq", [[true, "Sırayla aç"], [false, "Kilidi kapat"]])}</div>
  ${remCard()}
  <div class="set"><h3>Hâfız okuyuşu (ses paketi)</h3><p>${SES.available() ? (SES.ready() ? `Yüklü: ${esc((SES.meta() || {}).okuyan || "hâfız")} okuyuşu, Fâtiha, Amme cüzü ve alıştırmalardaki ayetler.` : `İndirilmedi. Fâtiha, Amme cüzü ve alıştırmalardaki ayetler hâfız okuyuşuyla${sesInfo && sesInfo.bytes ? ` (${mb(sesInfo.bytes)})` : ""}; bir kez indirilir, sonra internetsiz çalışır.`) : "Ses paketi bu sürümde yok."}</p>${SES.available() ? `<div class="row"><button class="btn" id="sesI">${SES.ready() ? "Güncelle" : sesPartTxt() || "İndir"}</button>${SES.ready() ? `<button class="btn" id="sesDel">Sil</button>` : ""}</div>` : ""}</div>
  <div class="set"><h3>Ses efektleri ve titreşim</h3>${pills("fx", [[true, "Ses efektleri açık"], [false, "Kapalı"]])}<div style="height:8px"></div>${pills("hap", [[true, "Titreşim açık"], [false, "Kapalı"]])}</div>
  <div class="set"><h3>Görünüm</h3>${pills("theme", [["auto", "Sistem"], ["light", "Açık"], ["dark", "Koyu"]])}</div>
  <div class="set"><h3>Yedekle ve geri yükle</h3><p>İlerlemen yalnızca bu cihazda saklanır. Telefon değiştirirken yedek dosyası alıp yeni cihazda geri yükleyebilirsin.${natPortOn() ? " Play uygulaması ilerlemenin bir kopyasını ayrıca kendi içinde saklar; tarayıcı verisi silinirse açılışta kendiliğinden geri yükler." : ""}</p><p class="note mut">Kayıt boyutu: ${Math.ceil(saveSize() / 1024)} KB (bu sitedeki bütün Tilmiz uygulamaları: ${Math.ceil(originSize() / 1024)} KB).</p>
    <div class="row"><button class="btn" id="bkSave">Yedek dosyası al</button><label class="btn" for="bkFile">Yedeği geri yükle</label><input type="file" id="bkFile" accept="application/json,.json" hidden></div>
    <details class="bkp"><summary>Metin olarak kopyala / yapıştır</summary><textarea id="bkTxt" rows="4" spellcheck="false"></textarea><div class="row"><button class="btn" id="bkCopy">Yedeği göster</button><button class="btn" id="bkPaste">Yapıştırılanı yükle</button></div></details></div>
  ${recoveryCard(true)}
  <div class="set"><h3>Sıfırla</h3><p>Bütün ilerlemeyi siler. Geri alınamaz; önce yedek almanı öneririz.</p><button class="btn danger hold" id="reset"><i class="holdbar"></i><span>Sıfırlamak için basılı tut</span></button></div>
  ${typeof appsBox === "function" ? appsBox() : ""}
  <details class="set about"><summary><b>Hakkında ve lisanslar</b></summary>
    <p>{{APP_NAME}} {{VERSION}} · {{DEV_NAME}}. Ücretsiz, reklamsız; kişisel veri toplamaz. Kaynak kodu GNU GPL 3.0 ya da sonraki sürümleriyle lisanslıdır.</p>
    <p>Kur’an metni: <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil Project</a>, Tanzil Quran Text (Uthmani, Version 1.1), Creative Commons Attribution 3.0. Metin değiştirilmeden kullanılmıştır; güncellemeler için tanzil.net’e bakınız.</p>
    <p>Dersler, okunuşlar ve sözlük bu uygulama için yazıldı. Tecvid renkleri ve soruların doğru yerleri metindeki işaretlerden otomatik bulunur; elle seçilen örnekler denetlendi. Bir hocadan dinleyerek çalışmanı öneririz.</p>
    ${SES.meta() ? `<p>Hâfız okuyuşu: ${esc(SES.meta().okuyan || "Bir hâfız")}${SES.meta().lisans ? " · " + esc(SES.meta().lisans) : ""}. Kaynak: Wikimedia Commons; ayetlere bölündü (<a href="${SES.base}LISANS.md" target="_blank" rel="noopener">kaynak ve lisans</a>).</p>` : ""}
    <p>Yazı tipleri: Amiri Quran ve Rubik (SIL Open Font License 1.1).</p>
    <p><a href="privacy.html">Gizlilik politikası</a> · <a href="mailto:{{CONTACT_EMAIL}}">{{CONTACT_EMAIL}}</a></p></details>`;
  bindRemCard(); bindRecovery();
  $("#setBack").onclick = () => { if (history.length > 1) history.back(); else nav("dersler"); };
  app.querySelectorAll("[data-set]").forEach(b => b.onclick = () => { const raw = b.dataset.v, v = raw === "true" ? true : raw === "false" ? false : isNaN(+raw) ? raw : +raw; S.set[b.dataset.set] = v; save(); applyTheme(); if (["rem", "remStreak"].includes(b.dataset.set)) schedulePlan(); settings(); });
  $("#bkSave").onclick = () => { try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([exportText()], { type: "application/json" })); a.download = "tilmiz-tecvid-yedek-" + dayStr() + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast("Yedek dosyası indirildi."); } catch (e) { toast("Dosya kaydedilemedi; metin olarak kopyalayabilirsin."); } };
  $("#bkFile").onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const err = importText(String(r.result)); toast(err || "Yedek geri yüklendi."); if (!err) settings(); }; r.readAsText(f); };
  $("#bkCopy").onclick = () => { $("#bkTxt").value = exportText(); $("#bkTxt").select(); };
  $("#bkPaste").onclick = () => { const err = importText($("#bkTxt").value.trim()); toast(err || "Yedek geri yüklendi."); if (!err) settings(); };
  holdButton($("#reset"), 2000, () => { S = Object.assign(DEF(), { nbReset: 1 }); save(); try { natBackup(true, true); } catch (e) {} applyTheme(); toast("İlerleme sıfırlandı."); lv = { mode: "list" }; nav("dersler"); });
  const si = $("#sesI"); if (si) si.onclick = async () => { try { await SES.install((i, n) => { si.textContent = `${i}/${n}`; sesPart(i, n); }); sesPart(); toast("Ses paketi indirildi."); } catch (er) { toast("İndirme yarıda kaldı; “Devam et” ile kaldığı yerden sürer."); } settings(); };
  const sd = $("#sesDel"); if (sd) sd.onclick = async () => { if (!confirm("Hâfız okuyuşu telefondan silinsin mi? İstediğin zaman yeniden indirebilirsin.")) return; await SES.remove(); toast("Ses paketi silindi."); settings(); };
}
function applyTheme() {
  const t = S.set.theme, de = document.documentElement; if (t === "light" || t === "dark") de.dataset.theme = t; else delete de.dataset.theme;
  const a = THEMES.find(x => x[0] === S.set.acc); de.dataset.acc = a && badgeCount() >= a[2] ? a[0] : "firuze";
}

// ---------- yönlendirici ----------
// ---------- Mushaf: Kur’an’ın tamamı (Tanzil metni, Medine mushafı sayfa düzeni) ----------
// Sayfalar uç uca dizilir, aşağı kaydırdıkça yenileri eklenir; sağa/sola sürükleyince bir sayfa ileri/geri gider.
// İki parmakla büyütülüp küçültülür. Kaldığı sayfadan açılır. Kelimeye dokununca işaret ve not. Sağ altta tek küçük düğme: Git · İşaretler · Menü.
// Hizb: Türkiye’deki kullanımla her cüz 4 hizb (Tanzil’in 8 çeyreğinden ikişer).
let MSH = null, mshErr = false;
const arNum = n => n.toLocaleString("ar-EG");
function mshPrep(M) {
  M.sOf = new Uint8Array(M.text.length); M.suras.forEach(([, n, st], i) => M.sOf.fill(i + 1, st, st + n));
  const find = (arr, x) => { let lo = 0, hi = arr.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= x) lo = m; else hi = m - 1; } return lo; };
  M.pageOf = i => find(M.page, i) + 1; M.juzOf = i => find(M.juz, i) + 1;
  M.hizbOf = i => { const q = find(M.hizbQ, i); return (q >> 1) % 4 + 1; }; // cüz içindeki hizb (1–4)
  M.hizbStart = (j, h) => M.hizbQ[(j - 1) * 8 + (h - 1) * 2];
  return M;
}
const mst = () => { if (!S.mp || !Array.isArray(S.mp.bm)) S.mp = Object.assign({ p: 1, z: 1, bm: [] }, obj(S.mp)); if (!S.mp.z) S.mp.z = 1; return S.mp; };
const mshAyaRef = i => { const s = MSH.sOf[i]; return [s, i - MSH.suras[s - 1][2] + 1]; };
// Bir sayfanın HTML'i: sure başlıkları, besmele, kelime kelime dokunulabilir ayetler
function mshPage(p) {
  const M = MSH, st = mst(), a0 = M.page[p - 1], a1 = p < 604 ? M.page[p] : M.text.length, marks = new Set(st.bm.filter(b => b.i !== undefined).map(b => b.i + ":" + b.w));
  let h = "";
  for (let i = a0; i < a1; i++) {
    const [s, a] = mshAyaRef(i), sp = TJ.splitBasmala(s, a, M.text[i]);
    if (a === 1) h += `<div class="msura"><span class="ar" lang="ar">سُورَةُ ${M.suras[s - 1][0]}</span><small>${esc(M.names[s - 1])} · ${M.suras[s - 1][1]} ayet</small></div>${sp.b ? `<div class="mbsm ar" lang="ar">${sp.b}</div>` : ""}`;
    const an = TJ.analyze(sp.t), cls = st.tj ? clsOf(an, { nm: 1, med: 1, klk: 1, lr: 1 }) : () => ""; // hangi kuralın renkli olacağı Tecvid renkleri panelinde (S.mp.tjc)
    let body = ayahHtml(an, cls, wi => ` data-mw="${i}:${wi}"`);
    if (marks.size) body = body.replace(/data-mw="(\d+:\d+)"/g, (m, k) => marks.has(k) ? m + ' data-bm="1"' : m);
    h += `<span class="may">${body}</span> <span class="an">﴿${arNum(a)}﴾</span> `;
  }
  return `<section class="mpage" data-p="${p}" lang="ar" dir="rtl"><div class="ar mtext">${h}</div><div class="mno">${arNum(p)}</div></section>`;
}
let mshWin = null, mshOnScroll = null; // görünen sayfa aralığı [ilk, son]; kaydırma dinleyicisi
function mushafView() {
  const st = mst();
  if (!MSH) { app.innerHTML = `<h2>Mushaf${hdr}</h2><p class="sub" style="text-align:center;padding:40px 0">${mshErr ? "Mushaf yüklenemedi. İnternet bağlantını kontrol et." : "Mushaf açılıyor…"}</p>`; if (!mshErr) dataLazy("mushaf").then(M => { MSH = mshPrep(M); if (view === "mushaf") render(); }).catch(() => { mshErr = true; if (view === "mushaf") render(); }); return; }
  mshGoto(st.p, st.focus);
}
// İstenen sayfadan başlayarak sayfaları çizer (önce bir, sonra iki sayfa); hedef kelime varsa ona kaydırır
function mshGoto(p, focus) {
  const st = mst(); p = Math.min(604, Math.max(1, p)); st.p = p; delete st.focus; save();
  mshWin = [Math.max(1, p - 1), Math.min(604, p + 2)];
  let pages = ""; for (let k = mshWin[0]; k <= mshWin[1]; k++) pages += mshPage(k);
  app.innerHTML = `<div class="mscroll" id="mScroll" style="${mshStyle()}">${pages}</div>
    <div class="mfab"><button class="mfabb" id="mFab" aria-label="Mushaf menüsü: Git, İşaretler, Tecvid renkleri">☰</button></div>`;
  const el = app.querySelector(`.mpage[data-p="${p}"]`);
  const target = focus ? app.querySelector(`[data-mw="${focus}"]`) : null;
  requestAnimationFrame(() => { (target || el).scrollIntoView({ block: target ? "center" : "start" }); if (!target) window.scrollBy(0, -8); if (target) { target.classList.add("flash"); setTimeout(() => target.classList.remove("flash"), 1600); } });
  mshBind();
}
function mshBind() {
  const box = $("#mScroll"), st = mst();
  $("#mFab").onclick = e => { e.stopPropagation(); mshMenu(); };
  // Kısa dokunuş bir şey yapmaz (okurken yanlışlıkla açılmasın); basılı tutunca kelimenin tecvid kuralı, işaret ve not
  let lp = null;
  const lpOff = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
  box.addEventListener("pointerdown", e => { const w = e.target.closest("[data-mw]"); lpOff(); if (!w || (e.pointerType === "mouse" && e.button !== 0)) return; lp = { x: e.clientX, y: e.clientY, t: setTimeout(() => { lp = null; box.dataset.lp = "1"; mshWordBubble(w); if (navigator.vibrate) try { navigator.vibrate(15); } catch (x) {} }, 480) }; });
  box.addEventListener("pointermove", e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) lpOff(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => box.addEventListener(ev, lpOff));
  box.addEventListener("contextmenu", e => { if (e.target.closest("[data-mw]")) e.preventDefault(); });
  box.onclick = e => { if (box.dataset.lp) { delete box.dataset.lp; e.stopPropagation(); } };
  // aşağı/yukarı kaydırdıkça sayfa ekle; görünen sayfayı kaydet
  let tick = 0;
  const onScroll = () => {
    if (view !== "mushaf" || !box.isConnected) { removeEventListener("scroll", onScroll); return; }
    if (tick) return; tick = requestAnimationFrame(() => {
      tick = 0; const H = innerHeight;
      if (box.getBoundingClientRect().bottom < H * 2.5 && mshWin[1] < 604) { mshWin[1]++; box.insertAdjacentHTML("beforeend", mshPage(mshWin[1])); }
      if (box.getBoundingClientRect().top > -H * 1.5 && mshWin[0] > 1) { const before = document.documentElement.scrollHeight; mshWin[0]--; box.insertAdjacentHTML("afterbegin", mshPage(mshWin[0])); window.scrollBy(0, document.documentElement.scrollHeight - before); }
      const ps = box.querySelectorAll(".mpage"); // çok uzaktaki sayfaları kaldır (bellek)
      if (ps.length > 9) { const first = ps[0], last = ps[ps.length - 1]; if (first.getBoundingClientRect().bottom < -H * 4) { const hh = first.offsetHeight; first.remove(); mshWin[0]++; window.scrollBy(0, -hh); } else if (last.getBoundingClientRect().top > H * 5) { last.remove(); mshWin[1]--; } }
      let cur = null; for (const pg of box.querySelectorAll(".mpage")) { const r = pg.getBoundingClientRect(); if (r.top <= H * 0.35 && r.bottom > H * 0.35) { cur = +pg.dataset.p; break; } }
      if (cur && cur !== st.p) { st.p = cur; save(); }
    });
  };
  if (mshOnScroll) removeEventListener("scroll", mshOnScroll);
  mshOnScroll = onScroll; addEventListener("scroll", onScroll, { passive: true });
  // iki parmakla büyütme; tek parmakla sağa/sola sürükleyince bir sayfa
  let pinch = null, sw = null;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  box.addEventListener("touchstart", e => {
    if (e.touches.length === 2) { pinch = { d: dist(e.touches), z: st.z }; sw = null; }
    else if (e.touches.length === 1) sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  box.addEventListener("touchmove", e => {
    if (pinch && e.touches.length === 2) { e.preventDefault(); st.z = Math.min(2.6, Math.max(0.7, pinch.z * dist(e.touches) / pinch.d)); box.style.setProperty("--mz", st.z.toFixed(3)); }
  }, { passive: false });
  box.addEventListener("touchend", e => {
    if (pinch) { if (e.touches.length < 2) { pinch = null; save(); } return; }
    if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2.2 * Math.abs(dy) && Date.now() - sw0() < 800) mshGoto(st.p + (dx > 0 ? 1 : -1)); // Arapça mushaf: sağa = sonraki
  }, { passive: true });
  let swT = 0; const sw0 = () => swT; box.addEventListener("touchstart", () => { swT = Date.now(); }, { passive: true });
}
// Basılı tutulan kelime: o kelimedeki tecvid kuralları; yanında küçük işaret (🔖) ve not (📝) düğmeleri
function mshWordBubble(el) {
  closeBubble();
  const st = mst(), [i, w] = el.dataset.mw.split(":").map(Number), [s, a] = mshAyaRef(i), k = st.bm.findIndex(b => b.i === i && b.w === w), bm = st.bm[k];
  const an = TJ.analyze(TJ.splitBasmala(s, a, MSH.text[i]).t), uniq = [...new Set(an.rules.filter(r => r.p.some(p => p[0] === w)).map(r => r.r))];
  el.classList.add("sel");
  const b = document.createElement("div"); b.className = "wbub mwb"; b.setAttribute("role", "dialog");
  b.innerHTML = `<div class="mwh"><span class="ar" lang="ar">${an.words[w] ? an.words[w].t : el.textContent}</span><span class="mwbtn"><button class="ib" id="bmT" aria-label="${bm ? "İşareti kaldır" : "İşaret koy"}" aria-pressed="${!!bm}" title="İşaret">${bm ? "🔖" : "🏷️"}</button><button class="ib" id="bmN" aria-label="Not" title="Not">📝</button></span></div>
    <div class="mut">${esc(MSH.names[s - 1])} ${a}. ayet · ${MSH.pageOf(i)}. sayfa${bm && bm.note ? ` · <span class="mnote">${esc(bm.note)}</span>` : ""}</div>
    ${uniq.length ? `<ul>${uniq.map(r => `<li><i class="dot" style="background:var(--c-${RCLS[r]})"></i><b>${esc(RULE[r].ad)}</b>: ${rich(esc(RULE[r].kisa))}</li>`).join("")}</ul>` : `<p class="mut">Bu kelimede işaretlenen bir tecvid kuralı yok.</p>`}
    <div class="mwn" hidden><textarea id="bmNote" rows="2" placeholder="Not (isteğe bağlı)">${esc(bm ? bm.note || "" : "")}</textarea><div class="row"><button class="btn primary" id="bmSave">Notu kaydet</button></div></div>`;
  document.body.appendChild(b); bubAt = null;
  const r = el.getBoundingClientRect(), wd = Math.min(320, innerWidth - 16), left = Math.max(8, Math.min(innerWidth - wd - 8, r.left + r.width / 2 - wd / 2));
  Object.assign(b.style, { width: wd + "px", left: left + scrollX + "px", top: r.bottom + scrollY + 6 + "px" });
  b.style.setProperty("--ax", Math.max(14, Math.min(wd - 14, r.left + r.width / 2 - left)) + "px");
  b.addEventListener("click", e => e.stopPropagation());
  const done = msg => { closeBubble(); const keep = scrollY; mshRefresh(); window.scrollTo(0, keep); if (msg) toast(msg); };
  b.querySelector("#bmT").onclick = () => { if (bm) st.bm.splice(k, 1); else st.bm.unshift({ i, w, p: MSH.pageOf(i), note: "", at: dayStr() }); save(); done(bm ? "İşaret kaldırıldı" : "🔖 İşaret konuldu"); };
  b.querySelector("#bmN").onclick = () => { const n = b.querySelector(".mwn"); n.hidden = false; n.querySelector("textarea").focus(); };
  b.querySelector("#bmSave").onclick = () => { const note = b.querySelector("#bmNote").value.trim(); if (bm) bm.note = note; else st.bm.unshift({ i, w, p: MSH.pageOf(i), note, at: dayStr() }); save(); done("📝 Not kaydedildi"); };
}
// İşaretler değişince görünen sayfaları yeniden çiz (kaydırma yeri korunur)
function mshRefresh() { const box = $("#mScroll"); if (!box) return; box.querySelectorAll(".mpage").forEach(pg => { pg.outerHTML = mshPage(+pg.dataset.p); }); box.setAttribute("style", mshStyle()); }
function sheet(title, html) {
  const el = document.createElement("div"); el.className = "bmodal msheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="bcard sheetc">${html}</div>`;
  document.body.appendChild(el);
  const close = () => el.remove();
  el.addEventListener("click", e => { if (e.target === el || e.target.closest("[data-close]")) close(); });
  return { el, close };
}
// Tecvid renkleri: hangi kural renkli görünür ve hangi renkte (S.mp.tjc: { sınıf: renk | "off" }); renk seçilmezse varsayılan
const TJ_CLS = [["gun", "Ğunne ve ihfâ"], ["ikl", "İklâb"], ["idg", "İdğâm (okunmayan harf)"], ["izh", "İzhâr"], ["mlz", "Lâzım med (6)"], ["mvc", "Muttasıl ve munfasıl (4–5)"],
  ["mcz", "Ârız ve lîn (durunca)"], ["mtb", "Tabîî ve kısa medler (2)"], ["klk", "Kalkale"], ["kln", "Kalın okunan"], ["inc", "İnce okunan"]];
const TJ_PAL = ["#16843B", "#0A7FA8", "#7A4FB0", "#C2185B", "#D2302A", "#D9790B", "#A9811A", "#1C5BC4", "#8A8F94"];
const mshStyle = () => { const st = mst(), c = obj(st.tjc); return `--mz:${st.z}` + TJ_CLS.map(([k]) => c[k] === "off" ? `;--c-${k}:currentColor` : c[k] ? `;--c-${k}:${c[k]}` : "").join(""); };
let mshGo = "sure", mshJuz = 0;
// ☰: üç seçenek (Git · İşaretler · Tecvid renkleri); her biri kendi panelini açar
function mshMenu() {
  const fab = $(".mfab"); if (!fab) return;
  const old = $(".mpop"); if (old) { old.remove(); return; }
  const pop = document.createElement("div"); pop.className = "mpop"; pop.setAttribute("role", "menu");
  pop.innerHTML = [["git", "🧭 Git"], ["isaret", "🔖 İşaretler"], ["renk", "🎨 Tecvid renkleri"]].map(([k, t]) => `<button role="menuitem" data-mp="${k}">${t}</button>`).join("");
  fab.appendChild(pop);
  pop.querySelectorAll("[data-mp]").forEach(b => b.onclick = e => { e.stopPropagation(); pop.remove(); mshPanel(b.dataset.mp); });
  setTimeout(() => document.addEventListener("click", function off(e) { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener("click", off); } }), 0);
}
function mshPanel(tab) {
  const M = MSH, st = mst(), T = { git: "Git", isaret: "İşaretler", renk: "Tecvid renkleri" }[tab];
  const sh = sheet(T, "");
  const go = (p, focus) => { sh.close(); mst().focus = focus; mshGoto(p, focus); };
  const draw = () => {
    const cur = st.p, a0 = M.page[cur - 1], curJ = M.juzOf(a0);
    let h = `<div class="sh"><b>${T}</b><button class="linkbtn" data-close aria-label="Kapat">✕</button></div>`;
    if (tab === "git") {
      const a1 = cur < 604 ? M.page[cur] : M.text.length, names = [...new Set(Array.from({ length: a1 - a0 }, (_, k) => M.sOf[a0 + k]))].map(x => M.names[x - 1]).join(" · ");
      h += `<p class="note mut mcur">Şu an: ${esc(names)} · Cüz ${curJ} · Hizb ${M.hizbOf(a0)} · Sayfa ${cur}</p>`;
      h += `<div class="pills msub">${[["sure", "Sure"], ["cuz", "Cüz"], ["sayfa", "Sayfa"]].map(([k, t]) => `<button data-mg="${k}" aria-pressed="${mshGo === k}">${t}</button>`).join("")}</div>`;
      if (mshGo === "sure") h += `<input class="dq" id="mq" type="search" placeholder="Sure ara (ör. Yâsîn, 36)" autocomplete="off"><div class="mlist ms2" id="ml">${M.names.map((n, i) => `<button data-sp="${M.pageOf(M.suras[i][2])}" data-q="${esc(trKey(n))} ${i + 1}"><span>${i + 1}. ${esc(n)}</span></button>`).join("")}</div>`;
      if (mshGo === "cuz") h += mshJuz ? `<button class="linkbtn" data-juz="0">‹ Bütün cüzler</button><h3 class="sec">${mshJuz}. cüz</h3><div class="mgrid h4">${[1, 2, 3, 4].map(k => { const i = M.hizbStart(mshJuz, k), [s, a] = mshAyaRef(i); return `<button data-sp="${M.pageOf(i)}"><b>${k}. hizb</b><small>${esc(M.names[s - 1])} ${a}</small></button>`; }).join("")}</div>`
        : `<p class="note mut">Bir cüze dokun, 4 hizbinden birini seç.</p><div class="mgrid">${M.juz.map((x, i) => `<button data-juz="${i + 1}"${curJ === i + 1 ? ' class="on"' : ""}>${i + 1}. cüz</button>`).join("")}</div>`;
      if (mshGo === "sayfa") h += `<div class="mpgo"><input class="dq" id="mpn" type="number" inputmode="numeric" min="1" max="604" value="${cur}" aria-label="Sayfa numarası"><button class="btn primary" id="mpb">Git</button></div><p class="note mut">1–604 arası (Medine mushafı sayfa düzeni).</p>
        <div class="sh"><b>Yazı boyu</b></div><div class="pills"><button data-zz="-0.15" aria-label="Yazıyı küçült">A−</button><button data-zz="0.15" aria-label="Yazıyı büyüt">A+</button></div><p class="note mut">İki parmakla sayfayı büyütüp küçültebilirsin.</p>`;
    }
    if (tab === "isaret") h += st.bm.length ? `<div class="mlist">${st.bm.map((b, k) => { const i = b.i !== undefined ? b.i : M.page[b.p - 1], [s, a] = mshAyaRef(i), word = b.i !== undefined ? TJ.analyze(TJ.splitBasmala(s, a, M.text[i]).t).words[b.w] : null; return `<div class="mbm"><button data-sp="${M.pageOf(i)}" ${b.i !== undefined ? `data-fo="${b.i}:${b.w}"` : ""}><b>🔖 ${word ? `<span class="ar" lang="ar">${word.t}</span> · ` : ""}${esc(M.names[s - 1])} ${a}</b><span>${M.pageOf(i)}. sayfa · Cüz ${M.juzOf(i)}</span>${b.note ? `<span class="mnote">${esc(b.note)}</span>` : ""}</button><button class="linkbtn" data-del="${k}" aria-label="İşareti sil">✕</button></div>`; }).join("")}</div>` : `<p class="note mut">Henüz işaret yok. Mushafta bir kelimeye basılı tut, 🏷️ ile işaret koy; 📝 ile not yaz.</p>`;
    if (tab === "renk") { const c = obj(st.tjc); h += `<div class="pills"><button data-tjm aria-pressed="${!!st.tj}">${st.tj ? "Renkler açık" : "Renkler kapalı"}</button></div>${st.tj ? `<p class="note mut">Hangi kural renkli görünsün, hangi renkte? Bir renge dokun; “Yok” o kuralı renksiz yapar.</p><div class="tjset">${TJ_CLS.map(([k, t]) => `<div class="tjr"><span class="tjn"><i class="dot" style="background:${c[k] && c[k] !== "off" ? c[k] : `var(--c-${k})`}"></i>${esc(t)}</span><span class="tjp">${TJ_PAL.map(col => `<button class="sw${c[k] === col ? " on" : ""}" data-tc="${k}" data-col="${col}" style="background:${col}" aria-label="${esc(t)}: renk"></button>`).join("")}<button class="sw off${c[k] === "off" ? " on" : ""}" data-tc="${k}" data-col="off" aria-label="${esc(t)}: renksiz">Yok</button></span></div>`).join("")}</div><button class="linkbtn" id="tjReset">Varsayılan renkler</button>` : ""}`; }
    sh.el.querySelector(".sheetc").innerHTML = h;
    sh.el.querySelectorAll("[data-mg]").forEach(b => b.onclick = () => { mshGo = b.dataset.mg; mshJuz = 0; draw(); });
    sh.el.querySelectorAll("[data-juz]").forEach(b => b.onclick = () => { mshJuz = +b.dataset.juz; draw(); });
    sh.el.querySelectorAll("[data-sp]").forEach(b => b.onclick = () => go(+b.dataset.sp, b.dataset.fo));
    sh.el.querySelectorAll("[data-del]").forEach(b => b.onclick = e => { e.stopPropagation(); st.bm.splice(+b.dataset.del, 1); save(); draw(); mshRefresh(); });
    sh.el.querySelectorAll("[data-zz]").forEach(b => b.onclick = () => { st.z = Math.min(2.6, Math.max(0.7, st.z + +b.dataset.zz)); save(); const bx = $("#mScroll"); if (bx) bx.style.setProperty("--mz", st.z); });
    const tj = sh.el.querySelector("[data-tjm]"); if (tj) tj.onclick = () => { st.tj = !st.tj; save(); draw(); mshRefresh(); };
    sh.el.querySelectorAll("[data-tc]").forEach(b => b.onclick = () => { const c = st.tjc = obj(st.tjc); c[b.dataset.tc] = c[b.dataset.tc] === b.dataset.col ? undefined : b.dataset.col; if (!c[b.dataset.tc]) delete c[b.dataset.tc]; save(); draw(); mshRefresh(); });
    const tr = sh.el.querySelector("#tjReset"); if (tr) tr.onclick = () => { st.tjc = {}; save(); draw(); mshRefresh(); };
    const mq = sh.el.querySelector("#mq"); if (mq) mq.oninput = () => { const k = trKey(mq.value.trim()); sh.el.querySelectorAll("#ml [data-q]").forEach(b => b.hidden = !!k && !b.dataset.q.includes(k)); };
    const pb = sh.el.querySelector("#mpb"); if (pb) { const pn = sh.el.querySelector("#mpn"); pb.onclick = () => go(+pn.value || 1); pn.onkeydown = e => { if (e.key === "Enter") pb.click(); }; }
  };
  draw();
}
const VIEWS = { dersler: lessonsView, antrenman: trainView, mushaf: mushafView, gelisim: growth, ayarlar: settings, sozluk: dictView };
function render() { VIEWS[view](); }
function nav(t) { if (location.hash !== "#" + t) location.hash = "#" + t; route(); }
function route() {
  const h = location.hash.slice(1); view = VIEWS[h] ? h : "dersler";
  if (gq && gq.v !== view && ["dersler", "antrenman", "mushaf", "gelisim"].includes(view)) gq = null;
  document.querySelectorAll(".msheet, .mpop").forEach(x => x.remove()); // yarım soru başka sekmede görünmesin
  if (playing && !(view === "antrenman" && av.mode === "read")) stopPlay();
  closeBubble();
  document.querySelectorAll("nav.tabs a").forEach(a => { if (a.dataset.v === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  render(); window.scrollTo(0, 0);
}
addEventListener("hashchange", () => { handleTransferReturn(); route(); });
document.querySelectorAll("nav.tabs a").forEach(a => a.addEventListener("click", () => {
  if (a.dataset.v !== view) return;
  gq = null; if (view === "dersler") lv = { mode: "list" }; if (view === "antrenman") av = { mode: "hub" };
  render(); window.scrollTo(0, 0);
}));
app.addEventListener("click", e => {
  const h = e.target.closest("[data-hd]"); if (h) { nav(h.dataset.hd); return; }
  const s = e.target.closest("[data-ses]"); if (s) SES.play(s.dataset.ses);
});
checkBadges();
applyTheme();
SES.onfail = () => toast("Bu kayıt çalınamadı. Ayarlar → Hâfız okuyuşu → Güncelle ile paketi onarabilirsin.");
SES.init().then(() => render()); // indirilmiş paket okununca: indirme kartı gizlenir, dinle düğmeleri görünür
handleTransferReturn();
route();
if (loadErr) setTimeout(() => toast(loadErr), 600);
// T4: yarım kalan ders alıştırması varsa (son 7 gün) açılışta doğrudan oraya dönülür
function resumeLesson() { const sq = S.q, k = sq && /^L:/.test(sq.id) ? LES.findIndex(L => "L:" + L.id === sq.id) : -1;
  if (k >= 0 && view === "dersler" && Date.now() - sq.t < 7 * 864e5) { lv = { mode: "les", k, step: 0, resume: 1 }; render(); } }
resumeLesson();
schedulePlan();
try { performance.mark("tilmiz-ready"); } catch (e) {}
