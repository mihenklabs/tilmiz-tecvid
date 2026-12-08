"use strict";
// {{APP_NAME}} – tecvid öğrenme uygulaması. Veri DATA("ad") ile okunur (tek dosyada <script type="application/json">, sitede ayrı dosyalar).
const DATA = id => { const D = window.__TT_DATA; if (D) return D[id]; return JSON.parse(document.getElementById(id).textContent); };
// ---------- veri ----------
const Q = DATA("quran"), KR = DATA("kurallar"), ORN = DATA("ornekler"), DRS = DATA("dersler"), HRF = DATA("harfler"), VKF = DATA("vakif");
TJ.setBasmala(Q.s[1][0]);
const RULE = Object.fromEntries(KR.map(r => [r.id, r]));
const LESSONS = DRS.dersler, LIDX = Object.fromEntries(LESSONS.map((L, k) => [L.id, k]));
const SURAS = Object.keys(Q.s).map(Number).sort((a, b) => a - b);
const LETTERS = "ءبتثجحخدذرزسشصضطظعغفقكلمنهوي";
// ---------- yardımcılar ----------
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick1 = a => a[Math.floor(Math.random() * a.length)];
const nowMin = () => Math.floor(Date.now() / 60000);
const dayStr = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const fmt = n => Number(n).toLocaleString("tr-TR");
const NFD = s => s.normalize("NFD");
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600); }
const AR_RUN = /[؀-ۿݐ-ݿࢠ-ࣿ]+(?:[ ،][؀-ۿݐ-ݿࢠ-ࣿ]+)*/g;
const arWrap = h => h.split(/(<[^>]*>)/).map(p => p.startsWith("<") ? p : p.replace(AR_RUN, m => `<span class="ar" lang="ar">${m}</span>`)).join("");
const refName = ref => { const [s, a] = ref.split(":"); return `${Q.names[s]} ${a}`; };
// Ayet metni (Tanzil, değiştirilmeden); ilk ayetteki besmele gösterimde ayrılır
function ayah(ref) {
  const [s, a] = ref.split(":").map(Number);
  const t = (Q.s[s] && Q.s[s][a - 1]) || Q.x[ref];
  return t ? TJ.splitBasmala(s, a, t) : null;
}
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
    return q ? `<span class="ar q" lang="ar" title="${esc(refName(m[1]))}">${q}</span>` : `<span class="ar" lang="ar">${esc(m[2])}</span>`;
  }).join("");
}
const STAR = b => b >= 8 ? 4 : b >= 6 ? 3 : b >= 5 ? 2 : b >= 1 ? 1 : 0;
const STAR_FIRST = [0, 1, 5, 6, 8];
const stars = n => `<span class="stars" aria-label="${n} yıldız">${"★".repeat(n)}<i>${"★".repeat(4 - n)}</i></span>`;

// ---------- durum ----------
const KEY = "tilmiz-tecvid-v1";
const DEF = () => ({ v: 1, t: 0, p: {}, ls: {}, set: { seq: true, daily: 8, goal: 100, fx: true, auto: true, theme: "auto", tj: { nm: true, med: true, klk: true, lr: true } }, log: {}, md: {}, rd: {}, bd: null, xp: 0, day: { d: "", n: 0, ok: [] }, streak: { last: "", c: 0 }, welcomed: 0 });
function normalize(o) {
  const d = DEF(); o = o && typeof o === "object" ? o : {};
  return Object.assign(d, o, { set: Object.assign(d.set, o.set || {}, { tj: Object.assign(d.set.tj, (o.set || {}).tj || {}) }), day: Object.assign(d.day, o.day || {}), streak: Object.assign(d.streak, o.streak || {}), p: o.p || {}, ls: o.ls || {}, log: o.log || {}, md: o.md || {}, rd: o.rd || {} });
}
let S = DEF();
try { const raw = localStorage.getItem(KEY); if (raw) S = normalize(JSON.parse(raw)); } catch (e) {}
function save() {
  try { checkBadges(); } catch (e) {}
  S.t = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
}
function applyTheme() { if (S.set.theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = S.set.theme; }

// ---------- öğeler (aralıklı tekrarın birimi) ----------
// Her dersin öğeleri: elle yazılmış sorular, üretilen sorular (harf mahreci, sıfat, nûn kuralı, lâm, vakıf işareti)
// ve dersin kurallarına ait doğrulanmış ayet örnekleri (data/ornekler.json).
const ITEMS = [], ITEM = {};
const addItem = it => { if (ITEM[it.id]) return; ITEM[it.id] = it; ITEMS.push(it); LESSONS[LIDX[it.L]].items.push(it.id); };
for (const L of LESSONS) L.items = [];
for (const L of LESSONS) {
  (L.sor || []).forEach((q, j) => addItem(Object.assign({ id: L.id + ":" + j, L: L.id, type: "mc" }, q)));
  for (const g of L.gen || []) {
    const [k, v] = g.split(":");
    if (k === "mahrec") for (const ch of v) addItem({ id: "harf:" + ch, L: L.id, type: "mahrec", ch });
    else if (k === "sifat") addItem({ id: "sifat:" + v, L: L.id, type: "sifat", sid: v });
    else if (k === "vakif") for (const x of VKF[v]) addItem({ id: "vakif:" + x.id, L: L.id, type: "vakif", set: v, x });
    else addItem({ id: "gen:" + k, L: L.id, type: k });
  }
}
const EXAMPLES = [];
for (const [r, ref, word] of ORN) {
  const A = ayah(ref), an = TJ.analyze(A.t), wi = an.words.findIndex(w => w.t === word);
  const inst = an.rules.find(x => x.r === r && x.p[0][0] === wi);
  if (!inst) continue; // testler her örneğin bulunduğunu denetler
  const ex = { id: `ex:${r}:${ref}:${wi}`, L: RULE[r].ders, type: "ex", r, ref, wi, pos: inst.p };
  EXAMPLES.push(ex); addItem(ex);
}
const MAHREC = Object.fromEntries(HRF.mahrec.map(m => [m.n, m]));
const HARF = Object.fromEntries(HRF.harf.map(h => [h[0], h]));
const SIFAT = Object.fromEntries(HRF.sifat.map(s => [s.id, s]));
const NUN_RULE = ch => "ءهعحغخ".includes(ch) ? "izhar" : "ينمو".includes(ch) ? "idgam_g" : "لر".includes(ch) ? "idgam_bg" : ch === "ب" ? "iklab" : "ihfa";
const KAMERI = "ءبجحخعغفقكمهوي";
const RCLS = { izhar: "izh", izhar_s: "izh", lam_kamer: "izh", idgam_g: "gun", ihfa: "gun", ihfa_s: "gun", gunne: "gun", idgam_mim: "gun", iklab: "ikl",
  idgam_bg: "idg", idgam_misl: "idg", idgam_mutecanis: "idg", idgam_mutekarib: "idg", lam_sems: "idg", med_lazim: "mlz", med_muttasil: "mvc", med_munfasil: "mvc", med_sila_t: "mvc",
  med_ariz: "mcz", med_lin: "mcz", med_tabii: "mtb", med_bedel: "mtb", med_ivaz: "mtb", med_sila_k: "mtb", kalkale_s: "klk", kalkale_k: "klk", ra_kalin: "kln", celal_kalin: "kln", ra_ince: "inc", celal_ince: "inc" };
const TG = r => (RULE[r].grup === "nun" || RULE[r].grup === "mim") ? "nm" : RULE[r].grup === "med" ? "med" : r.startsWith("kalkale") ? "klk" : "lr";
const TG_ORDER = ["nm", "klk", "med", "lr"];
const TG_NAME = { nm: "Nûn ve mîm", med: "Medler", klk: "Kalkale", lr: "Lâm, râ" };

// Ayeti harf harf çizer: cls(wi, ci) → sınıf; renkli okuma ve örnek sorularında kullanılır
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
function exampleHtml(ex) {
  const A = ayah(ex.ref), an = TJ.analyze(A.t), on = new Set(ex.pos.map(p => p.join(":")));
  return `<div class="ayah ar" lang="ar">${ayahHtml(an, (w, c) => on.has(w + ":" + c) ? "hl" : "")}</div><div class="ref">${esc(refName(ex.ref))}</div>`;
}

// Soru üretimi: { p: soru (html), o: [{h, ok}], fact: doğru bilgi (html), big: true/false }
function opts(correct, wrongs, n = 4) { const o = [{ h: correct, ok: true }]; for (const w of shuffle([...new Set(wrongs)])) { if (o.length >= n) break; if (w !== correct) o.push({ h: w, ok: false }); } return shuffle(o); }
const arBig = t => `<div class="big ar" lang="ar">${t}</div>`;
function makeQ(it) {
  if (it.type === "mc") return { p: `<div class="q">${rich(esc(it.q).replace(/&lt;(\/?b)&gt;/g, "<$1>"))}</div>`, o: opts(rich(esc(it.a)), it.o.map(x => rich(esc(x)))), fact: `<div class="q">${rich(it.q)}</div><div class="ans">${rich(it.a)}</div>` };
  if (it.type === "mahrec") {
    const h = HARF[it.ch], m = MAHREC[h[2]];
    return { p: arBig(it.ch) + `<div class="q">${esc(h[1])} harfi nereden çıkar?</div>`, o: opts(esc(m.t), HRF.mahrec.filter(x => x.n !== m.n && x.n !== 1 && x.n !== 17).map(x => esc(x.t))), fact: arBig(it.ch) + `<div class="q">${esc(h[1])}</div><div class="ans">${esc(m.t)}</div>` };
  }
  if (it.type === "sifat") {
    const s = SIFAT[it.sid], ch = pick1([...s.h]);
    return { p: `<div class="q">Hangisi <b>${esc(s.ad)}</b> sıfatı taşıyan harflerdendir?</div>`, o: opts(`<span class="ar">${ch}</span>`, [...LETTERS].filter(x => !s.h.includes(x)).map(x => `<span class="ar">${x}</span>`)), fact: `<div class="q">${esc(s.ad)}</div><div class="ans ar" lang="ar">${[...s.h].join(" ")}</div>` };
  }
  if (it.type === "nunkural") {
    const ch = pick1([...LETTERS].filter(x => x !== "ن")), r = NUN_RULE(ch);
    return { p: `<div class="q">Nûn-i sâkin ya da tenvinden sonra ${arBig(ch)} gelirse hangi kural olur?</div>`, o: opts(RULE[r].ad, ["izhar", "idgam_g", "idgam_bg", "iklab", "ihfa"].map(x => RULE[x].ad)), fact: `<div class="q">Nûn-i sâkin ve tenvin</div><div class="note">${["izhar", "idgam_g", "idgam_bg", "iklab", "ihfa"].map(x => `<b>${RULE[x].ad}</b>: ${rich(esc(RULE[x].kisa))}`).join("<br>")}</div>` };
  }
  if (it.type === "lamharf") {
    const ch = pick1([...LETTERS].filter(x => x !== "ا")), k = KAMERI.includes(ch);
    const A = "İzhâr-ı kamerî: lâm okunur", B = "İdğâm-ı şemsî: lâm okunmaz";
    return { p: `<div class="q">ٱلْ’dan sonra ${arBig(ch)} gelirse lâm nasıl okunur?</div>`.replace("ٱلْ", '<span class="ar">ٱلْ</span>'), o: opts(k ? A : B, [k ? B : A]), fact: `<div class="q">Kamerî harfler</div><div class="ans ar" lang="ar">${[...KAMERI].join(" ")}</div><div class="q">Şemsî harfler</div><div class="ans ar" lang="ar">${[...LETTERS].filter(x => !KAMERI.includes(x)).join(" ")}</div>` };
  }
  if (it.type === "vakif") {
    const all = VKF[it.set], x = it.x, lbl = it.set === "medine" ? "Medine mushafı" : "Türkiye mushafları";
    return { p: arBig(`<span class="mk">${x.s}</span>`) + `<div class="q">${lbl}: bu işaret ne anlama gelir?</div>`, o: opts(esc(x.m), all.filter(y => y.m !== x.m).map(y => esc(y.m))), fact: arBig(`<span class="mk">${x.s}</span>`) + `<div class="q">${esc(x.ad)} (${lbl})</div><div class="ans">${esc(x.m)}</div>` };
  }
  if (it.type === "ex") {
    const R = RULE[it.r];
    return { p: exampleHtml(it) + `<div class="q">İşaretli yerde hangi tecvid kuralı var?</div>`, o: opts(esc(R.ad), R.sec.map(x => esc(RULE[x].ad))), fact: exampleHtml(it) + `<div class="ans">${esc(R.ad)}</div><div class="note">${rich(esc(R.kisa))}</div>`, ex: true };
  }
  return null;
}
const itemNote = it => it.type === "ex" ? rich(esc(RULE[it.r].kisa)) : it.n ? rich(esc(it.n)) : "";

// ---------- aralıklı tekrar ----------
// S.p[id] = [kutu 1–8, sonraki tekrar (dk), doğru, yanlış, son çalışma (dk)]
// Kurallar (Tilmiz ile aynı): yıldız, öğe en son çalışıldığı günden farklı bir günde doğru bilinince artar (kutu 1–2 hep ilerler);
// doğru bilinen öğe o gün yeniden sorulmaz; yanlış ya da "Bilmiyorum" denen öğe birkaç soru sonra yeniden gelir ve bir kademe düşer.
const INT = [0, 1, 10, 1440, 4320, 10080, 23040, 43200, 86400];
const RETRY_GAP = 3;
const lastStudy = s => s[4] !== undefined ? s[4] : s[1] - (INT[s[0]] || 0);
const studiedToday = s => dayStr(new Date(lastStudy(s) * 60000)) === dayStr();
function ensureDay() { const t = dayStr(); if (S.day.d !== t) S.day = { d: t, n: 0, ok: [] }; }
function markStudy() { const t = dayStr(); if (S.streak.last === t) return; const y = new Date(); y.setDate(y.getDate() - 1); S.streak.c = S.streak.last === dayStr(y) ? S.streak.c + 1 : 1; S.streak.last = t; }
function streakNow() { const y = new Date(); y.setDate(y.getDate() - 1); return (S.streak.last === dayStr() || S.streak.last === dayStr(y)) ? S.streak.c : 0; }
function logDay(f, n) { const d = dayStr(), e = S.log[d] = S.log[d] || {}; e[f] = (e[f] || 0) + n; }
function addXP(n) { S.xp = (S.xp || 0) + n; logDay("xp", n); }
const todayXP = () => (S.log[dayStr()] || {}).xp || 0;
const lessonOpen = L => !!(S.ls[L.id] && S.ls[L.id].r);
const lessonPassed = L => !!(S.ls[L.id] && (S.ls[L.id].b || 0) >= 6);
const lessonUnlocked = L => { const k = LIDX[L.id]; return !S.set.seq || k === 0 || lessonPassed(LESSONS[k - 1]) || lessonOpen(L); };
function newPool() { const out = []; for (const L of LESSONS) if (lessonOpen(L)) for (const id of L.items) if (!S.p[id]) out.push(id); return out; }
function counts() { let learn = 0, known = 0, due = 0; const nm = nowMin(); for (const k in S.p) { if (!ITEM[k]) continue; const s = S.p[k]; if (s[0] >= 5) known++; else learn++; if (s[1] <= nm) due++; } return { learn, known, due }; }
const leftToday = () => { const ok = new Set(S.day.ok); return Object.keys(S.p).filter(k => ITEM[k] && !ok.has(k)).length; };
function grade(id, ok) {
  ensureDay();
  const nm = nowMin();
  let s = S.p[id];
  if (!s) s = S.p[id] = [1, nm, 0, 0, nm - 1440];
  let up = false;
  if (ok) {
    up = s[0] < 3 || !studiedToday(s);
    if (up) s[0] = Math.min(8, s[0] + 1);
    s[2]++; s[1] = nm + (s[0] >= 3 ? Math.round(INT[s[0]] * (0.9 + Math.random() * 0.2)) : INT[s[0]]);
    if (s[0] < 3) retry = retry.filter(r => r.id !== id).concat({ id, at: cardNo + RETRY_GAP + 1 });
    else if (!S.day.ok.includes(id)) S.day.ok.push(id);
  } else {
    const st = STAR(s[0]); s[0] = st <= 1 ? 1 : STAR_FIRST[st - 1]; s[3]++; s[1] = nm + 10;
    retry = retry.filter(r => r.id !== id).concat({ id, at: cardNo + RETRY_GAP + 1 });
  }
  s[4] = nm;
  markStudy(); logDay("r", 1); if (ok) logDay("ok", 1);
  addXP(ok ? 10 : 2);
  recent.push(id); if (recent.length > 2) recent.shift();
  return up;
}
let recent = [], retry = [], cardNo = 0, cur = null, more = false, sinceNew = 0, advTimer = null;
function pick() {
  ensureDay(); cardNo++;
  const nm = nowMin(), okd = new Set(S.day.ok);
  const usable = id => S.p[id] && ITEM[id] && !okd.has(id);
  retry = retry.filter(r => usable(r.id));
  const rr = retry.find(r => r.at <= cardNo && !recent.includes(r.id));
  if (rr) { retry.splice(retry.indexOf(rr), 1); return q(rr.id); }
  const inRetry = new Set(retry.map(r => r.id)), due = [], rest = []; let learning = 0;
  for (const id in S.p) {
    if (!ITEM[id]) continue;
    if (S.p[id][0] <= 2) learning++;
    if (!usable(id) || recent.includes(id) || inRetry.has(id)) continue;
    (S.p[id][1] <= nm ? due : rest).push(id);
  }
  const ord = (a, b) => S.p[a][0] - S.p[b][0] || S.p[a][1] - S.p[b][1];
  due.sort(ord);
  const np = newPool(), nid = np.length ? np[0] : null;
  const canNew = nid !== null && S.day.n < (+S.set.daily || 8) + (S.day.bonus || 0) && learning < 12;
  const intro = () => { sinceNew = 0; return { type: "intro", id: nid, Q: makeQ(ITEM[nid]) }; };
  if (due.length) { if (canNew && sinceNew >= 3) return intro(); sinceNew++; return q(due[0]); }
  if (canNew) return intro();
  if (more && rest.length) { rest.sort(ord); return q(rest[0]); }
  if (retry.length) { const r = retry.find(x => !recent.includes(x.id)) || retry[0]; retry.splice(retry.indexOf(r), 1); return q(r.id); }
  more = false;
  return { type: "done" };
}
const q = id => ({ type: "q", id, Q: makeQ(ITEM[id]), picked: null });

// ---------- ses efektleri (Web Audio; ayarlardan kapatılabilir) ----------
let actx = null;
function fx(ok) {
  if (!S.set.fx) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.frequency.setValueAtTime(ok ? 660 : 220, t); if (ok) o.frequency.setValueAtTime(880, t + 0.08);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.26);
  } catch (e) {}
}
function buzz(ok) { try { if (navigator.vibrate) navigator.vibrate(ok ? 15 : [35, 50, 35]); } catch (e) {} }

// ---------- Çalış ----------
let view = "calis", planOpen = false;
function header() {
  const st = streakNow();
  return `<div class="top"><div class="brand"><span class="logo" aria-hidden="true">۞</span>{{APP_NAME}}</div><div class="streak">${st ? "🔥 " + st + " gün üst üste" : "Bugün ilk çalışmanı yap"}</div><button class="ib" data-go="ayarlar" aria-label="Ayarlar">⚙</button></div>`;
}
function optsHtml(c) {
  const a = c.picked;
  return `<div class="opts${c.Q.o.some(o => o.h.length > 40) ? " one" : ""}">${c.Q.o.map((o, k) => { let cls = ""; if (a !== null) cls = o.ok ? "ok" : k === a ? "no" : "dim"; return `<button class="${cls}" data-o="${k}" ${a !== null ? "disabled" : ""}>${o.h}</button>`; }).join("")}</div>`;
}
function study() {
  clearTimeout(advTimer);
  if (!cur) cur = pick();
  let h = header();
  const anyOpen = LESSONS.some(lessonOpen);
  if (!anyOpen && !Object.keys(S.p).length) {
    h += `<section class="tile welcome"><h2>Hoş geldin!</h2><p>{{APP_NAME}} Kur’an okurken tecvid kurallarını tanımayı adım adım öğretir. Önce bir dersi oku; dersteki bilgiler burada aralıklı tekrarla pekişir: bilemediklerin sık, bildiklerin seyrek sorulur.</p></section>
      <div class="row"><button class="btn primary" id="first">İlk derse başla: ${esc(LESSONS[0].t)}</button></div>`;
    app.innerHTML = h; $("#first").onclick = () => goLesson(0); return;
  }
  if (cur.type !== "q" || cur.picked === null) h += planCard();
  if (more && cur.type !== "done") h += `<p class="sub">Ek tekrar · bugün ${fmt(leftToday())} öğe kaldı <button class="linkbtn" id="moreEnd">Bitir</button></p>`;
  if (cur.type === "intro") {
    const it = ITEM[cur.id];
    h += `<section class="tile card"><span class="badge">Yeni bilgi</span><span class="badge r">${esc(LESSONS[LIDX[it.L]].t)}</span>${cur.Q.fact}</section>
      <div class="row"><button class="btn" id="knowit">Zaten biliyorum</button><button class="btn primary" id="start">Öğrendim, sor</button></div>`;
  } else if (cur.type === "q") {
    const it = ITEM[cur.id], s = S.p[cur.id] || [0];
    h += `<section class="tile card"><span class="badge">${esc(LESSONS[LIDX[it.L]].t)}</span><span class="badge r">${stars(STAR(s[0]))}</span>${cur.Q.p}</section>${optsHtml(cur)}`;
    if (cur.picked === null) h += `<div class="links"><button class="linkbtn" id="dunno">Bilmiyorum</button></div>`;
    else {
      const ok = cur.Q.o[cur.picked] && cur.Q.o[cur.picked].ok, note = itemNote(it);
      h += `<div class="fb" role="status"><div class="verdict ${ok ? "good" : "bad"}">${ok ? "Doğru! " + (cur.up === false ? "Bugün daha önce yanlış yaptığın için yıldızı artmadı." : s[0] < 3 ? "Biraz sonra bir kez daha soracağım." : "Bugün yeniden sorulmayacak.") : (cur.dunno ? "Bilmiyorum dedin." : "Yanlış.") + " Birkaç soru sonra yeniden soracağım."}</div>${ok ? "" : `<div>Doğrusu: <b>${cur.Q.o.find(o => o.ok).h}</b></div>`}${note ? `<div class="mut">${note}</div>` : ""}</div>
        <div class="row"><button class="btn primary" id="next">Devam</button></div>`;
    }
  } else {
    const np = newPool().length, left = leftToday();
    h += `<section class="tile done"><h2>Aferin!</h2><p>Bugünkü yeni bilgiler ve bekleyen tekrarlar bitti.</p>${!np ? `<p>Yeni bilgiler için Dersler’den sıradaki dersi aç.</p>` : ""}</section>
      <div class="row">${np ? `<button class="btn" id="more5">5 yeni bilgi daha</button>` : `<button class="btn" id="toLes">Derslere git</button>`}${left ? `<button class="btn primary" id="early">Tekrara devam et</button>` : ""}</div>`;
  }
  app.innerHTML = h;
  bindPlan();
  const me = $("#moreEnd"); if (me) me.onclick = () => { more = false; cur = null; study(); };
  if (cur.type === "intro") {
    $("#start").onclick = () => { ensureDay(); const nm = nowMin(); S.p[cur.id] = [1, nm + 1, 0, 0, nm]; retry.push({ id: cur.id, at: cardNo + RETRY_GAP + 1 }); S.day.n++; markStudy(); logDay("n", 1); addXP(5); recent.push(cur.id); save(); cur = pick(); study(); };
    $("#knowit").onclick = () => { ensureDay(); const nm = nowMin(); S.p[cur.id] = [5, nm + INT[5], 1, 0, nm]; S.day.n++; save(); toast("İyi bildiklerine eklendi."); cur = pick(); study(); };
  } else if (cur.type === "q") {
    if (cur.picked === null) {
      const answer = (k, dunno) => {
        const ok = k >= 0 && cur.Q.o[k].ok; cur.picked = k; cur.dunno = dunno;
        if (!dunno) fx(ok); buzz(ok);
        cur.up = grade(cur.id, ok); save();
        study();
        if (ok && S.set.auto) advTimer = setTimeout(() => { if (view === "calis" && cur && cur.picked !== null) { cur = pick(); study(); } }, 1800);
        const n = $("#next"); if (n) n.focus({ preventScroll: true });
      };
      app.querySelectorAll("[data-o]").forEach(b => b.onclick = () => answer(+b.dataset.o, false));
      $("#dunno").onclick = () => answer(-1, true);
    } else $("#next").onclick = () => { clearTimeout(advTimer); cur = pick(); study(); };
  } else {
    const m = $("#more5"); if (m) m.onclick = () => { ensureDay(); S.day.bonus = (S.day.bonus || 0) + 5; save(); cur = pick(); study(); };
    const e = $("#early"); if (e) e.onclick = () => { more = true; cur = pick(); study(); };
    const tl = $("#toLes"); if (tl) tl.onclick = () => { location.hash = "#dersler"; };
  }
}

// ---------- günlük plan ve öneri ----------
function nextLesson() { for (let k = 0; k < LESSONS.length; k++) if (!lessonPassed(LESSONS[k])) return lessonUnlocked(LESSONS[k]) ? k : -1; return -1; }
function planItems() {
  ensureDay(); const c = counts(), lim = (+S.set.daily || 8) + (S.day.bonus || 0), np = newPool().length, nl = nextLesson();
  return [
    { t: c.due ? `Bekleyen ${c.due} tekrarı bitir` : "Bekleyen tekrar yok", ok: c.due === 0, go: "calis" },
    { t: np || S.day.n ? `${lim} yeni bilgi öğren (${Math.min(S.day.n, lim)}/${lim})` : "Yeni bilgi için bir ders aç", ok: S.day.n >= lim || (!np && S.day.n > 0), go: np ? "calis" : "ders" },
    nl >= 0 ? { t: `Ders: ${LESSONS[nl].t}`, ok: !!(S.ls[LESSONS[nl].id] || {}).d && (S.ls[LESSONS[nl].id].d === dayStr()), go: "ders" } : { t: "Pratik: Kuralı bul", ok: ((S.md.kural || {}).d === dayStr()), go: "kural" },
  ];
}
function suggest() {
  ensureDay(); const c = counts(), lim = (+S.set.daily || 8) + (S.day.bonus || 0);
  if (c.due > 0) return { why: `${c.due} bilgi tekrar bekliyor; önce onları bitirmek hafızayı en çok güçlendirir.`, go: () => goTab("calis") };
  if (S.day.n < lim && newPool().length) return { why: "Bugünkü yeni bilgilerin tamamlanmadı.", go: () => goTab("calis") };
  const k = nextLesson();
  if (k >= 0) return { why: `Sıradaki dersin: “${LESSONS[k].t}”.`, go: () => goLesson(k) };
  const mods = PRAC.filter(m => m.avail());
  if (!mods.length) return { why: "Önce bir ders aç; pratik bölümleri öğrendikçe açılır.", go: () => goTab("dersler") };
  const score = m => { const o = S.md[m.id] || { r: 0, w: 0 }, n = o.r + o.w; return n < 20 ? n / 20 - 1 : o.r / n; };
  mods.sort((a, b) => score(a) - score(b)); const m = mods[0], o = S.md[m.id] || { r: 0, w: 0 }, n = o.r + o.w;
  return { why: n < 20 ? `“${m.t}” bölümünü az çalıştın; biraz pratik iyi gelir.` : `En düşük başarı oranın “${m.t}” bölümünde (%${Math.round(100 * o.r / n)}).`, go: () => { goTab("pratik"); m.start(); } };
}
function planCard() {
  const P = planItems(), done = P.filter(x => x.ok).length, g = +S.set.goal || 100, t = todayXP();
  return `<details class="plan" id="planD"${planOpen ? " open" : ""}><summary><span class="pt"><b>Bugünün planı · ${done}/${P.length}</b><small>⭐ ${fmt(t)}/${fmt(g)} XP</small></span><button class="btn primary sm" id="quick">${done === P.length ? "Biraz daha" : "▶ Hızlı başla"}</button></summary>
    <div class="meter"><i style="width:${Math.min(100, 100 * t / g)}%"></i></div>
    <ul>${P.map((x, k) => `<li><button class="pli${x.ok ? " ok" : ""}" data-pi="${k}"><span>${x.ok ? "✓" : "○"}</span>${esc(x.t)}${x.ok ? "" : "<i>›</i>"}</button></li>`).join("")}</ul>
    <div class="row"><button class="btn" id="suggest">Ne çalışayım?</button></div></details>`;
}
function planGo(k) {
  const P = planItems();
  if (k === undefined) { k = P.findIndex(x => !x.ok); if (k < 0) { const sg = suggest(); toast(sg.why); sg.go(); return; } }
  const it = P[k];
  if (it.go === "calis") { if (it.ok && leftToday()) more = true; cur = null; if (view !== "calis") goTab("calis"); else study(); return; }
  if (it.go === "ders") { const n = nextLesson(); if (n >= 0) goLesson(n); else goTab("dersler"); return; }
  goTab("pratik"); PRAC[0].start();
}
function bindPlan() {
  const b = $("#suggest"); if (b) b.onclick = e => { e.preventDefault(); const s = suggest(); toast(s.why); s.go(); };
  const qk = $("#quick"); if (qk) qk.onclick = e => { e.preventDefault(); e.stopPropagation(); planGo(); };
  const d = $("#planD"); if (d) d.addEventListener("toggle", () => { planOpen = d.open; });
  app.querySelectorAll("[data-pi]").forEach(x => x.onclick = () => planGo(+x.dataset.pi));
}

// ---------- Dersler ----------
let dv = { mode: "hub" };
function goLesson(k) { dv = { mode: "lesson", k, step: 0 }; if (view !== "dersler") { location.hash = "#dersler"; } else render(); }
function lessonStars(L) { const ids = L.items.filter(id => S.p[id]); if (!ids.length) return ""; const avg = Math.round(ids.reduce((a, id) => a + STAR(S.p[id][0]), 0) / ids.length); return stars(avg); }
function lessonsHub() {
  const nl = nextLesson();
  let h = `<div class="top"><h2>Dersler</h2><button class="ib" data-go="ayarlar" aria-label="Ayarlar">⚙</button></div>`;
  if (nl >= 0) h += `<section class="tile next"><small>Sıradaki ders</small><h3>${esc(LESSONS[nl].t)}</h3><button class="btn primary" data-les="${nl}">${lessonOpen(LESSONS[nl]) ? "Devam et" : "Başla"}</button></section>`;
  for (const [g, gt] of DRS.gruplar) {
    h += `<div class="grp">${esc(gt)}</div><div class="list">`;
    LESSONS.forEach((L, k) => {
      if (L.g !== g) return;
      const un = lessonUnlocked(L), ls = S.ls[L.id] || {};
      const st = lessonPassed(L) ? `✓ ${ls.b}/8 ${lessonStars(L)}` : lessonOpen(L) ? (ls.b !== undefined ? `${ls.b}/8` : "başlandı") : un ? "" : "🔒";
      h += `<button class="li${un ? "" : " lock"}" data-les="${k}"><span class="tt">${k + 1}. ${esc(L.t)}<small>${L.items.length} bilgi</small></span><span class="st">${st}</span></button>`;
    });
    h += `</div>`;
  }
  if (S.set.seq) h += `<p class="sub" style="margin-top:12px">Dersler sırayla açılır: bir dersin alıştırmasını en az 6/8 ile geçince sıradaki ders açılır. Kilidi Ayarlar’dan kapatabilirsin.</p>`;
  app.innerHTML = h;
  app.querySelectorAll("[data-les]").forEach(b => b.onclick = () => {
    const L = LESSONS[+b.dataset.les];
    if (!lessonUnlocked(L)) { toast("Önce önceki dersin alıştırmasını 6/8 ile geç. (Ayarlar’dan kilidi kapatabilirsin.)"); return; }
    goLesson(+b.dataset.les);
  });
}
function stepHtml(s) {
  const m = s.match(/^@vakif:(\w+)$/);
  if (m) return VKF[m[1]].map(x => `<div class="vk"><span class="ar mk" lang="ar">${x.s}</span><span><b>${esc(x.ad)}</b>: ${esc(x.m)}</span></div>`).join("");
  return rich(s);
}
function lessonPage() {
  const L = LESSONS[dv.k];
  if (!lessonOpen(L)) { S.ls[L.id] = Object.assign(S.ls[L.id] || {}, { r: Date.now() }); save(); }
  const n = L.adim.length, st = Math.min(dv.step, n - 1);
  let h = `<div class="top"><button class="linkbtn" id="back">← Dersler</button><span class="mut">${dv.k + 1}/${LESSONS.length}</span></div><h2>${esc(L.t)}</h2>
    <div class="stepnav">Adım ${st + 1}/${n}</div>`;
  for (let i = 0; i <= st; i++) h += `<div class="step">${stepHtml(L.adim[i])}</div>`;
  if (st < n - 1) h += `<div class="row"><button class="btn primary" id="more">Devam</button></div>`;
  else {
    const rules = KR.filter(r => r.ders === L.id);
    if (rules.length) h += `<div class="box"><h3>Özet</h3>${rules.map(r => `<p><b>${esc(r.ad)}</b>: ${rich(esc(r.kisa))}</p>`).join("")}</div>`;
    const ls = S.ls[L.id] || {};
    h += `<div class="row"><button class="btn primary" id="quiz">Alıştırma (8 soru)</button></div>${ls.b !== undefined ? `<p class="sub">En iyi sonucun: ${ls.b}/8</p>` : ""}
      <p class="sub">Bu dersin ${L.items.length} bilgisi Çalış’ta aralıklı tekrarla sorulacak.</p>`;
  }
  app.innerHTML = h;
  $("#back").onclick = () => { dv = { mode: "hub" }; render(); };
  const mo = $("#more"); if (mo) mo.onclick = () => { dv.step++; render(); };
  const qz = $("#quiz"); if (qz) qz.onclick = () => startLessonQuiz(dv.k);
}
// Ders alıştırması: elle yazılmış sorular, üretilen sorular ve örnekler karışık 8 soru
function startLessonQuiz(k) {
  const L = LESSONS[k], ids = L.items;
  const ex = shuffle(ids.filter(id => ITEM[id].type === "ex")), other = shuffle(ids.filter(id => ITEM[id].type !== "ex"));
  const nEx = Math.min(ex.length, other.length ? 4 : 8);
  let qs = ex.slice(0, nEx).concat(other.slice(0, 8 - nEx));
  while (qs.length < 8) qs.push(pick1(ids));
  startQuiz({ kind: "ders", L: L.id, title: L.t, ids: shuffle(qs), back: () => { dv = { mode: "lesson", k, step: 99 }; goTab("dersler"); } });
}

// ---------- Ortak alıştırma ekranı (ders alıştırması ve pratik) ----------
let qz = null;
function startQuiz(o) { qz = Object.assign({ k: 0, score: 0, cur: null, results: [] }, o); if (o.kind === "ders") dv = { mode: "quiz" }; else pv = { mode: "quiz" }; render(); window.scrollTo(0, 0); }
function quizView() {
  clearTimeout(advTimer);
  if (!qz) { if (view === "dersler") { dv = { mode: "hub" }; } else pv = { mode: "hub" }; return render(); }
  const total = qz.ids.length;
  let h = `<div class="top"><button class="linkbtn" id="qback">← ${qz.kind === "ders" ? "Derse dön" : "Pratik"}</button><span class="mut">${esc(qz.title)}</span></div>`;
  if (qz.k >= total) {
    const pass = qz.kind !== "ders" || qz.score >= 6;
    h += `<section class="tile done"><h2>${qz.score}/${total}</h2><p>${qz.kind === "ders" ? (pass ? "Tebrikler, dersi geçtin!" + (qz.unlocked ? " Sıradaki ders açıldı." : "") : "Geçmek için en az 6 doğru gerekiyor. Dersi bir daha okuyup yeniden dene.") : "Alıştırma bitti."}</p></section>
      <div class="row"><button class="btn" id="again">Yeniden</button><button class="btn primary" id="qdone">${qz.kind === "ders" && pass && nextLesson() >= 0 ? "Sıradaki ders" : "Tamam"}</button></div>`;
    app.innerHTML = h;
    $("#qback").onclick = qz.back;
    $("#again").onclick = () => { const o = qz; if (o.kind === "ders") startLessonQuiz(LIDX[o.L]); else startQuiz(Object.assign({}, o, { k: 0, score: 0, cur: null, results: [], ids: o.regen ? o.regen() : o.ids })); };
    $("#qdone").onclick = () => { const o = qz; qz = null; if (o.kind === "ders" && pass && nextLesson() >= 0) goLesson(nextLesson()); else o.back(); };
    return;
  }
  if (!qz.cur) qz.cur = { id: qz.ids[qz.k], Q: makeQ(ITEM[qz.ids[qz.k]]), picked: null };
  const c = qz.cur, it = ITEM[c.id];
  h += `<div class="meter"><i style="width:${100 * qz.k / total}%"></i></div>
    <section class="tile card"><span class="badge">${qz.k + 1}/${total}</span>${c.Q.p}</section>${optsHtml(c)}`;
  if (c.picked === null) h += `<div class="links"><button class="linkbtn" id="dunno">Bilmiyorum</button></div>`;
  else {
    const ok = c.picked >= 0 && c.Q.o[c.picked].ok, note = itemNote(it);
    h += `<div class="fb" role="status"><div class="verdict ${ok ? "good" : "bad"}">${ok ? "Doğru!" : c.picked < 0 ? "Bilmiyorum dedin." : "Yanlış."}</div>${ok ? "" : `<div>Doğrusu: <b>${c.Q.o.find(o => o.ok).h}</b></div>`}${note ? `<div class="mut">${note}</div>` : ""}</div>
      <div class="row"><button class="btn primary" id="next">${qz.k + 1 < total ? "Devam" : "Sonucu gör"}</button></div>`;
  }
  app.innerHTML = h;
  $("#qback").onclick = () => { const b = qz.back; qz = null; b(); };
  if (c.picked === null) {
    const answer = k => {
      const ok = k >= 0 && c.Q.o[k].ok; c.picked = k;
      if (k >= 0) fx(ok); buzz(ok);
      if (ok) qz.score++;
      // ders alıştırması bilgiyi aralıklı tekrara ekler; pratik yalnızca başlanmış bilgilerin tekrarını sayar
      if (qz.kind === "ders" || S.p[c.id]) { if (!(S.p[c.id] && S.day.ok.includes(c.id))) grade(c.id, ok); }
      else { markStudy(); addXP(ok ? 5 : 1); }
      if (qz.kind !== "ders") { const m = S.md[qz.kind] = S.md[qz.kind] || { r: 0, w: 0 }; m[ok ? "r" : "w"]++; m.d = dayStr(); }
      if (qz.k + 1 >= qz.ids.length) finishQuiz();
      save(); render();
    };
    app.querySelectorAll("[data-o]").forEach(b => b.onclick = () => answer(+b.dataset.o));
    $("#dunno").onclick = () => answer(-1);
  } else $("#next").onclick = () => { qz.k++; qz.cur = null; render(); window.scrollTo(0, 0); };
}
function finishQuiz() {
  if (qz.kind !== "ders") return;
  const L = LESSONS[LIDX[qz.L]], ls = S.ls[L.id] = Object.assign(S.ls[L.id] || {}, { d: dayStr() });
  const was = lessonPassed(L);
  ls.b = Math.max(ls.b || 0, qz.score); ls.n = (ls.n || 0) + 1;
  if (qz.score === 8) ls.full = 1;
  logDay("L", 1);
  if (!was && lessonPassed(L)) { addXP(50); const nx = LESSONS[LIDX[L.id] + 1]; qz.unlocked = !!nx && S.set.seq; }
}

// ---------- Pratik ----------
let pv = { mode: "hub" };
const openExamples = () => EXAMPLES.filter(e => lessonOpen(LESSONS[LIDX[e.L]]));
let kuralGrp = "all";
const PRAC = [
  { id: "kural", t: "Kuralı bul", d: "Ayetteki işaretli yerde hangi tecvid kuralı var?", avail: () => openExamples().length >= 4,
    start: () => { const gen = () => shuffle(openExamples().filter(e => kuralGrp === "all" || TG(e.r) === kuralGrp)).slice(0, 10).map(e => e.id); startQuiz({ kind: "kural", title: "Kuralı bul", ids: gen(), regen: gen, back: () => { pv = { mode: "hub" }; goTab("pratik"); } }); } },
  { id: "vakif", t: "Vakıf işaretleri", d: "Mushaftaki durak işaretlerinin anlamı", avail: () => lessonOpen(LESSONS[LIDX.isaret]),
    start: () => { const gen = () => shuffle(ITEMS.filter(i => i.type === "vakif").map(i => i.id)).slice(0, 10); startQuiz({ kind: "vakif", title: "Vakıf işaretleri", ids: gen(), regen: gen, back: () => { pv = { mode: "hub" }; goTab("pratik"); } }); } },
  { id: "harf", t: "Harf bilgisi", d: "Mahreçler ve sıfatlar karışık", avail: () => ["mahrec1", "mahrec2", "mahrec3", "sifat1", "sifat2"].some(id => lessonOpen(LESSONS[LIDX[id]])),
    start: () => { const gen = () => shuffle(ITEMS.filter(i => (i.type === "mahrec" || i.type === "sifat") && lessonOpen(LESSONS[LIDX[i.L]])).map(i => i.id)).slice(0, 10); startQuiz({ kind: "harf", title: "Harf bilgisi", ids: gen(), regen: gen, back: () => { pv = { mode: "hub" }; goTab("pratik"); } }); } },
];
function practiceHub() {
  let h = `<div class="top"><h2>Pratik</h2><button class="ib" data-go="ayarlar" aria-label="Ayarlar">⚙</button></div>
    <section class="tile next"><small>Renkli okuma</small><h3>Kur’an’ı kurallara göre renklendirilmiş oku</h3><p>Fâtiha ve Amme cüzü. Renkli harfe dokununca o kelimedeki kuralları görürsün.</p><button class="btn primary" id="oku">Sure seç</button></section><div class="list">`;
  for (const m of PRAC) {
    const o = S.md[m.id], acc = o && o.r + o.w ? ` · %${Math.round(100 * o.r / (o.r + o.w))} doğru` : "";
    h += `<button class="li${m.avail() ? "" : " lock"}" data-pr="${m.id}"><span class="tt">${esc(m.t)}<small>${esc(m.d)}${acc}</small></span><span class="st">${m.avail() ? "›" : "🔒"}</span></button>`;
    if (m.id === "kural" && m.avail()) h += `<div class="seg" role="group" aria-label="Kural grubu">${[["all", "Hepsi"], ...TG_ORDER.map(g => [g, TG_NAME[g]])].map(([g, t]) => `<button data-kg="${g}" aria-pressed="${kuralGrp === g}">${t}</button>`).join("")}</div>`;
  }
  h += `</div><p class="sub" style="margin-top:12px">Pratik bölümleri, Dersler’de açtığın konularla dolar.</p>`;
  app.innerHTML = h;
  $("#oku").onclick = () => { pv = { mode: "suras" }; render(); };
  app.querySelectorAll("[data-kg]").forEach(b => b.onclick = () => { kuralGrp = b.dataset.kg; render(); });
  app.querySelectorAll("[data-pr]").forEach(b => b.onclick = () => {
    const m = PRAC.find(x => x.id === b.dataset.pr);
    if (!m.avail()) { toast("Bu bölüm için önce ilgili dersi aç."); return; }
    if (m.id === "kural" && !openExamples().some(e => kuralGrp === "all" || TG(e.r) === kuralGrp)) { toast("Bu grupta henüz açtığın bir ders yok."); return; }
    m.start();
  });
}
function surasView() {
  let h = `<div class="top"><button class="linkbtn" id="back">← Pratik</button></div><h2>Renkli okuma</h2><div class="list">`;
  for (const s of SURAS) h += `<button class="li" data-s="${s}"><span class="tt">${s}. ${esc(Q.names[s])}<small>${Q.s[s].length} ayet</small></span><span class="st">${S.rd[s] ? "✓" : "›"}</span></button>`;
  app.innerHTML = h + `</div>`;
  $("#back").onclick = () => { pv = { mode: "hub" }; render(); };
  app.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { pv = { mode: "read", s: +b.dataset.s, sel: null }; render(); window.scrollTo(0, 0); });
}
function readView() {
  const s = pv.s, tj = S.set.tj;
  if (!S.rd[s]) { S.rd[s] = dayStr(); markStudy(); addXP(5); save(); }
  const ayahs = Q.s[s].map((t, k) => { const A = TJ.splitBasmala(s, k + 1, t); return { b: A.b, an: TJ.analyze(A.t) }; });
  const clsOf = an => { const m = {}; for (const r of an.rules) { const g = TG(r.r); if (!tj[g]) continue; for (const [w, c] of r.p) { const k = w + ":" + c, prev = m[k]; if (!prev || TG_ORDER.indexOf(g) < TG_ORDER.indexOf(TG(prev))) m[k] = r.r; } } return (w, c) => m[w + ":" + c] ? "tj-" + RCLS[m[w + ":" + c]] : ""; };
  const legend = TG_ORDER.map(g => `<button class="chip${tj[g] ? " on" : ""}" data-tg="${g}" aria-pressed="${!!tj[g]}">${esc(TG_NAME[g])}</button>`).join("");
  const sw = [["gun", "Ğunne, ihfâ, ğunneli idğâm"], ["ikl", "İklâb"], ["idg", "Okunmayan / katılan harf"], ["izh", "İzhâr"], ["mlz", "Lâzım med (6)"], ["mvc", "Muttasıl, munfasıl (4–5)"], ["mcz", "Ârız, lîn (2–6)"], ["mtb", "Tabîî, bedel, ıvaz (2)"], ["klk", "Kalkale"], ["kln", "Kalın râ, lâm"], ["inc", "İnce râ, lâm"]];
  let h = `<div class="top"><button class="linkbtn" id="back">← Sureler</button></div><h2>${esc(Q.names[s])} suresi</h2>
    <div class="legend" role="group" aria-label="Gösterilecek kurallar">${legend}</div>
    <details class="box"><summary>Renklerin anlamı</summary><div class="legend">${sw.map(([c, t]) => `<span class="chip"><i style="background:var(--c-${c})"></i>${t}</span>`).join("")}</div></details>
    <div class="mushaf">`;
  ayahs.forEach((A, k) => {
    if (A.b) h += `<span class="ar bsm" lang="ar">${A.b}</span>`;
    h += `<span class="ar" lang="ar">${ayahHtml(A.an, clsOf(A.an), wi => ` data-w="${k}:${wi}"`)}</span> <span class="an">﴿${(k + 1).toLocaleString("ar-EG")}﴾</span> `;
  });
  h += `</div><div id="wd" class="box wd" ${pv.sel ? "" : "hidden"}></div>
    <p class="sub" style="margin-top:10px">Renkler, Tanzil metnindeki işaretlerden otomatik bulunur; ayet sonlarında durulduğu, ayet içinde durulmadığı varsayılır. Emin olunamayan yerler renklendirilmez. Okuyuşu mutlaka bir hocadan dinleyerek öğren.</p>`;
  app.innerHTML = h;
  $("#back").onclick = () => { pv = { mode: "suras" }; render(); };
  app.querySelectorAll("[data-tg]").forEach(b => b.onclick = () => { tj[b.dataset.tg] = !tj[b.dataset.tg]; save(); render(); });
  const showWord = key => {
    const [k, wi] = key.split(":").map(Number), A = ayahs[k], rs = A.an.rules.filter(r => r.p.some(p => p[0] === wi));
    const uniq = [...new Set(rs.map(r => r.r))];
    app.querySelectorAll(".w.sel").forEach(x => x.classList.remove("sel"));
    const el = app.querySelector(`[data-w="${key}"]`); if (el) el.classList.add("sel");
    const wd = $("#wd"); wd.hidden = false;
    wd.innerHTML = `<div class="ar" lang="ar">${A.an.words[wi].t}</div><div class="mut">${esc(Q.names[s])} ${k + 1}</div>${uniq.length ? `<ul>${uniq.map(r => `<li><b class="tj-${RCLS[r]}">${esc(RULE[r].ad)}</b>: ${rich(esc(RULE[r].kisa))}</li>`).join("")}</ul>` : `<p class="mut">Bu kelimede renklendirilen bir kural yok.</p>`}`;
  };
  app.querySelectorAll("[data-w]").forEach(el => el.onclick = () => { pv.sel = el.dataset.w; showWord(pv.sel); });
  if (pv.sel) showWord(pv.sel);
}
function practice() {
  if (pv.mode === "quiz") return quizView();
  if (pv.mode === "suras") return surasView();
  if (pv.mode === "read") return readView();
  practiceHub();
}
function lessons() {
  if (dv.mode === "quiz") return quizView();
  if (dv.mode === "lesson") return lessonPage();
  lessonsHub();
}

// ---------- Rozetler ----------
const learnedN = () => Object.keys(S.p).filter(k => ITEM[k] && S.p[k][0] >= 3).length;
const star4 = () => Object.keys(S.p).filter(k => ITEM[k] && S.p[k][0] >= 8).length;
const passedN = () => LESSONS.filter(lessonPassed).length;
const studyDays = () => Object.values(S.log).filter(e => (e.r || 0) + (e.xp || 0) > 0).length;
const rOf = id => (S.md[id] || {}).r || 0;
const BADGES = [];
const tier = (idf, title, desc, val, list) => { for (const n of list) BADGES.push([idf + n, title(n), desc(n), () => val() >= n]); };
BADGES.push(["ilk", "İlk adım", "İlk dersini aç", () => LESSONS.some(lessonOpen)]);
tier("b", n => n + " bilgi", n => n + " bilgiyi öğren (1★ üstü)", learnedN, [10, 25, 50, 100, 200, 300]);
tier("y", n => n + " × ★★★★", n => n + " bilgiyi dört yıldıza çıkar", star4, [10, 50, 100, 200]);
tier("s", n => n + " gün seri", n => n + " gün üst üste çalış", streakNow, [3, 7, 14, 30, 60, 100]);
tier("g", n => n + " çalışma günü", n => "Toplam " + n + " gün çalış", studyDays, [5, 10, 25, 50, 100]);
tier("xp", n => fmt(n) + " XP", n => "Toplam " + fmt(n) + " XP topla", () => S.xp || 0, [100, 500, 1000, 2500, 5000, 10000]);
tier("d", n => n === LESSONS.length ? "Bütün dersler" : n + " ders", n => n + " dersin alıştırmasını 6/8 ile geç", passedN, [1, 3, 6, 12, 18, LESSONS.length]);
for (const [g, gt] of DRS.gruplar) BADGES.push(["grp_" + g, gt, `“${gt}” bölümündeki bütün dersleri geç`, () => LESSONS.filter(L => L.g === g).every(lessonPassed)]);
tier("tam", n => n === 1 ? "Tam puan" : n + " tam puan", n => n + " ders alıştırmasını 8/8 bitir", () => Object.values(S.ls).filter(x => x.full).length, [1, 5, 10]);
tier("kb", n => n + " kural bulma", n => "Kuralı bul’da " + n + " doğru", () => rOf("kural"), [10, 50, 200, 500]);
tier("ok", n => n === SURAS.length ? "Bütün sureler" : n + " sure", n => "Renkli okumada " + n + " sure aç", () => Object.keys(S.rd).length, [1, 5, 15, SURAS.length]);
tier("vk", n => n + " vakıf işareti", n => "Vakıf işaretlerinde " + n + " doğru", () => rOf("vakif"), [10, 50]);
tier("hb", n => n + " harf bilgisi", n => "Harf bilgisinde " + n + " doğru", () => rOf("harf"), [10, 50]);
const BADGE_IDS = new Set(BADGES.map(b => b[0]));
const badgeCount = () => Object.keys(S.bd || {}).filter(id => BADGE_IDS.has(id)).length;
function checkBadges() {
  const first = !S.bd; S.bd = S.bd || {}; const won = [];
  for (const [id, t, , c] of BADGES) { if (S.bd[id]) continue; let ok = false; try { ok = c(); } catch (e) {} if (ok) { S.bd[id] = dayStr(); won.push(t); } }
  if (won.length && !first) setTimeout(() => toast(won.length > 2 ? "🏅 " + won.length + " yeni rozet" : "🏅 Yeni rozet: " + won.join(", ")), 300);
}

// ---------- Gelişim ----------
function growth() {
  const c = counts(), st = [0, 0, 0, 0, 0]; for (const k in S.p) if (ITEM[k]) st[STAR(S.p[k][0])]++;
  const g = +S.set.goal || 100, t = todayXP(); let r = 0, w = 0; for (const k in S.p) if (ITEM[k]) { r += S.p[k][2]; w += S.p[k][3]; }
  const days = [...Array(30).keys()].reverse().map(i => { const d = dayStr(new Date(Date.now() - i * 864e5)); return (S.log[d] || {}).xp || 0; }), mx = Math.max(10, ...days);
  const nextB = BADGES.filter(b => !(S.bd || {})[b[0]]).slice(0, 3);
  let h = `<div class="top"><h2>Gelişim</h2><button class="ib" data-go="ayarlar" aria-label="Ayarlar">⚙</button></div>
    <div class="stats"><div class="stat"><b>🔥 ${streakNow()}</b><span>gün seri</span></div><div class="stat"><b>${fmt(S.xp || 0)}</b><span>toplam XP</span></div><div class="stat"><b>${passedN()}/${LESSONS.length}</b><span>ders geçildi</span></div></div>
    <div class="box"><h3>Bugün</h3><div>⭐ ${fmt(t)}/${fmt(g)} XP</div><div class="meter"><i style="width:${Math.min(100, 100 * t / g)}%"></i></div><div class="mut">Bekleyen tekrar: ${c.due} · bugün yeni: ${S.day.d === dayStr() ? S.day.n : 0}</div></div>
    <div class="box"><h3>Bilgilerin</h3><div class="chips">${[1, 2, 3, 4].map(n => `<span class="chip">${stars(n)} ${st[n]}</span>`).join("")}<span class="chip">Başlanmadı ${ITEMS.length - Object.keys(S.p).filter(k => ITEM[k]).length}</span></div>
      <p class="mut" style="margin:8px 0 0">Doğru cevap oranı: ${r + w ? "%" + Math.round(100 * r / (r + w)) : "—"}</p></div>
    <div class="box"><h3>Bölümler</h3>${DRS.gruplar.map(([gid, gt]) => { const Ls = LESSONS.filter(L => L.g === gid), p = Ls.filter(lessonPassed).length; return `<div>${esc(gt)} <span class="mut">${p}/${Ls.length}</span></div><div class="meter"><i style="width:${100 * p / Ls.length}%"></i></div>`; }).join("")}</div>
    <div class="box"><h3>Son 30 gün (XP)</h3><div class="bars" aria-label="Son 30 günün XP grafiği">${days.map(x => `<i class="${x ? "" : "z"}" style="height:${Math.max(3, 100 * x / mx)}%" title="${x} XP"></i>`).join("")}</div></div>
    <div class="box"><h3>Rozetler · ${badgeCount()}/${BADGES.length}</h3>${nextB.length ? `<p class="mut">Sıradakiler:</p><ul>${nextB.map(b => `<li><b>${esc(b[1])}</b> · ${esc(b[2])}</li>`).join("")}</ul>` : ""}
      <details><summary>Bütün rozetler</summary><div class="chips" style="margin-top:8px">${BADGES.map(b => `<span class="chip${(S.bd || {})[b[0]] ? " on" : ""}" title="${esc(b[2])}">${(S.bd || {})[b[0]] ? "🏅" : "·"} ${esc(b[1])}</span>`).join("")}</div></details></div>
    <details class="box"><summary><b>Bilgilerim</b> (derslere göre)</summary>${LESSONS.filter(L => L.items.some(id => S.p[id])).map(L => `<h3>${esc(L.t)}</h3><div class="chips">${L.items.filter(id => S.p[id]).map(id => `<span class="chip">${stars(STAR(S.p[id][0]))} ${esc(itemLabel(ITEM[id]))}</span>`).join("")}</div>`).join("") || `<p class="mut">Henüz yok.</p>`}</details>`;
  app.innerHTML = h;
}
function itemLabel(it) {
  if (it.type === "ex") return RULE[it.r].ad + " · " + refName(it.ref);
  if (it.type === "mahrec") return it.ch + " mahreci";
  if (it.type === "sifat") return SIFAT[it.sid].ad;
  if (it.type === "vakif") return it.x.ad;
  if (it.type === "nunkural") return "Nûn-i sâkin kuralları";
  if (it.type === "lamharf") return "Kamerî ve şemsî harfler";
  return it.q.replace(/<[^>]*>/g, "").slice(0, 48);
}

// ---------- Ayarlar ----------
const LICENSE_HTML = `<p>{{APP_NAME}} özgür yazılımdır: GNU GPL-3.0 (ya da sonraki sürümleri) ile lisanslanmıştır. Ücretsizdir, reklam göstermez, kişisel veri toplamaz.</p>
  <p>Kur’an metni: <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil Project</a>, Tanzil Quran Text (Uthmani, Version 1.1), Creative Commons Attribution 3.0. Metin değiştirilmeden kullanılmıştır; güncellemeler için tanzil.net’e bakınız.</p>
  <p>Yazı tipleri: Amiri Quran ve Rubik (SIL Open Font License 1.1).</p>`;
function settings() {
  const set = S.set;
  const sel = (id, v, list) => `<select id="${id}">${list.map(([k, t]) => `<option value="${k}"${String(v) === String(k) ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  let h = `<div class="top"><button class="linkbtn" id="back">← Geri</button></div><h2>Ayarlar</h2>
  <div class="set"><h3>Çalışma</h3>
    <label>Günlük yeni bilgi ${sel("daily", set.daily, [[4, "4"], [8, "8"], [12, "12"], [20, "20"]])}</label>
    <label>Günlük XP hedefi ${sel("goal", set.goal, [[50, "50"], [100, "100"], [200, "200"], [300, "300"]])}</label>
    <label>Dersleri sırayla aç <input type="checkbox" id="seq"${set.seq ? " checked" : ""}></label>
    <label>Doğru cevaptan sonra otomatik geç <input type="checkbox" id="auto"${set.auto ? " checked" : ""}></label>
    <label>Doğru/yanlış sesleri <input type="checkbox" id="fx"${set.fx ? " checked" : ""}></label>
    <label>Tema ${sel("theme", set.theme, [["auto", "Cihaza göre"], ["light", "Açık"], ["dark", "Koyu"]])}</label></div>
  <div class="set"><h3>Yedekle ve geri yükle</h3><p>İlerlemen yalnızca bu cihazda saklanır. Telefon değiştirirken yedek dosyası alıp yeni cihazda geri yükleyebilirsin.</p>
    <div class="row"><button class="btn" id="exp">Yedek al</button><button class="btn" id="imp">Yedeği geri yükle</button></div><input type="file" id="impf" accept="application/json,.json" hidden></div>
  <div class="set"><h3>Ses</h3><p>${SES.available() ? (SES.ready() ? "Ses paketi yüklü." : "Ses paketi indirilmedi.") : "Ses paketi henüz yok. Kur’an okuması için cihazın konuşma sesi yeterli olmadığından uygulama şimdilik sessiz çalışır; sesli örnekler hazır olunca buradan indirilebilecek."}</p>${SES.available() ? `<div class="row"><button class="btn" id="sesI">${SES.ready() ? "Güncelle" : "İndir"}</button></div>` : ""}</div>
  <div class="set"><h3>Sıfırla</h3><p>Bütün ilerlemeni siler. Önce yedek almanı öneririz.</p><div class="row"><button class="btn" id="reset">İlerlemeyi sıfırla</button></div></div>
  <div class="set"><h3>Hakkında ve lisanslar</h3>${LICENSE_HTML}<p>Sürüm {{VERSION}} · {{DEV_NAME}}${location.protocol === "https:" ? ` · <a href="privacy.html">Gizlilik politikası</a>` : ""}${"{{CONTACT_EMAIL}}" ? ` · <a href="mailto:{{CONTACT_EMAIL}}">{{CONTACT_EMAIL}}</a>` : ""}</p></div>`;
  app.innerHTML = h;
  $("#back").onclick = () => { if (history.length > 1) history.back(); else location.hash = "#calis"; };
  const num = id => $("#" + id).onchange = e => { set[id] = +e.target.value; save(); };
  num("daily"); num("goal");
  $("#theme").onchange = e => { set.theme = e.target.value; save(); applyTheme(); };
  for (const id of ["seq", "auto", "fx"]) $("#" + id).onchange = e => { set[id] = e.target.checked; save(); };
  $("#exp").onclick = () => {
    const txt = JSON.stringify({ app: "tilmiz-tecvid", v: 1, at: new Date().toISOString(), S }, null, 1);
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" })); a.download = "tilmiz-tecvid-yedek-" + dayStr() + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast("Yedek dosyası indirildi."); } catch (e) { toast("Yedek alınamadı."); }
  };
  $("#imp").onclick = () => $("#impf").click();
  $("#impf").onchange = async e => { const f = e.target.files[0]; if (!f) return; restoreBackup(await f.text()); };
  $("#reset").onclick = () => { if (!confirm("Bütün ilerlemen silinecek. Emin misin?")) return; S = DEF(); save(); cur = null; retry = []; toast("İlerleme sıfırlandı."); location.hash = "#calis"; };
  const si = $("#sesI"); if (si) si.onclick = async () => { try { await SES.install((i, n) => { si.textContent = `${i}/${n}`; }); toast("Ses paketi indirildi."); } catch (er) { toast("Ses paketi indirilemedi."); } render(); };
}
function restoreBackup(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { toast("Dosya okunamadı."); return false; }
  if (!o || o.app !== "tilmiz-tecvid" || !o.S) { toast("Bu bir Tilmiz Tecvid yedeği değil."); return false; }
  if (!confirm("Yedekteki ilerleme şimdikinin yerine geçecek. Devam edilsin mi?")) return false;
  S = normalize(o.S); save(); cur = null; retry = []; applyTheme(); toast("Yedek geri yüklendi."); render(); return true;
}

// ---------- yönlendirici ----------
const VIEWS = { calis: study, dersler: lessons, pratik: practice, gelisim: growth, ayarlar: settings };
function render() { VIEWS[view](); }
function goTab(t) { if (view === t) render(); else location.hash = "#" + t; }
function route() {
  clearTimeout(advTimer);
  const h = location.hash.slice(1); view = VIEWS[h] ? h : "calis";
  document.querySelectorAll("nav.tabs a").forEach(a => { if (a.dataset.v === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (view === "calis" && cur && cur.type === "done") cur = null;
  render(); window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
// Aynı sekmeye yeniden dokununca o sekmenin ana ekranına dönülür
document.querySelectorAll("nav.tabs a").forEach(a => a.addEventListener("click", () => {
  if (a.dataset.v !== view) return;
  if (view === "dersler") { dv = { mode: "hub" }; qz = null; } if (view === "pratik") { pv = { mode: "hub" }; qz = null; }
  render(); window.scrollTo(0, 0);
}));
app.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) location.hash = "#" + g.dataset.go; });
applyTheme();
SES.init().then(() => { if (view === "ayarlar") render(); });
route();
