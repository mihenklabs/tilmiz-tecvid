// ---------- Tecvid çözümleyici: Tanzil Uthmani (1.1) metnindeki işaretlerden kuralları bulur ----------
// Hafs rivayeti, ayetler vasl ile okunur, ayet sonunda durulur (ayet içindeki vakıf işaretlerinde durma hesaba katılmaz).
// Tanzil metnindeki ipuçları: sükûnlu nûn (نْ) izhâr, harekesiz nûn (ن) idğam/ihfâ, ۢ ۭ iklâb, ٓ uzun med,
// ٰ (üstün elif) ve harekesiz ا و ي med harfi, ۟ okunmayan harf, ۥ ۦ zamir sılası, ٱ vasl hemzesi.
// Emin olunamayan durumlar (ör. iki türlü okunabilen ra) işaretlenmez.
const TJ = (() => {
  const F = "َ", D = "ُ", K = "ِ", SK = "ْ", SH = "ّ", TF = "ً", TD = "ٌ", TK = "ٍ";
  const MADDA = "ٓ", HAMZA_A = "ٔ", DAG = "ٰ", SIL = "۟", SIL2 = "۠", IQ1 = "ۢ", IQ2 = "ۭ";
  const isBase = ch => /[ء-يٱـۥۦ]/.test(ch);
  const isArabicWord = t => /[ء-يٱ]/.test(t);
  const HAMZA = "ءأإؤئ", THROAT = "ءأإؤئهعحغخ", QALQ = "قطبجد", ISTILA = "خصضغطقظ";
  let BASMALA = null; // Fâtiha 1. ayet (Tanzil metninden, setBasmala ile)
  // Harf kümesi: temel harf + işaretler
  function cluster(str) {
    const out = [];
    for (const ch of str) {
      if (isBase(ch) || !out.length) out.push({ b: ch, m: "" });
      else out[out.length - 1].m += ch;
    }
    for (const c of out) {
      const m = c.m;
      c.s = c.b + m;
      c.v = m.includes(F) ? "a" : m.includes(D) ? "u" : m.includes(K) ? "i" : null;
      c.tn = m.includes(TF) ? "an" : m.includes(TD) ? "un" : m.includes(TK) ? "in" : null;
      c.sk = m.includes(SK); c.sh = m.includes(SH); c.md = m.includes(MADDA); c.dag = m.includes(DAG);
      c.sil = m.includes(SIL) || m.includes(SIL2); c.iq = m.includes(IQ1) || m.includes(IQ2);
      c.hz = HAMZA.includes(c.b) || (c.b === "ـ" && m.includes(HAMZA_A)); // hemze
      c.bare = !c.v && !c.tn && !c.sk && !c.sh;
      c.wasl = c.b === "ٱ";
    }
    return out;
  }
  // Ayet metnini kelimelere ayırır; yalnızca işaretten oluşan parçalar (vakıf, secde, hizb) önceki kelimeye eklenir
  function parse(text) {
    const words = [], lead = [];
    for (const tok of text.split(" ").filter(Boolean)) {
      if (isArabicWord(tok)) words.push({ t: tok, cl: cluster(tok), mk: [] });
      else if (words.length) words[words.length - 1].mk.push(tok);
      else lead.push(tok);
    }
    return { words, lead };
  }
  // Okunan harf mi? (vasl hemzesi, okunmayan harf, tenvinden sonraki elif, yalın tatvil okunmaz)
  function spoken(cl, i) {
    const c = cl[i];
    if (c.sil || c.wasl) return false;
    if (c.b === "ـ" && !c.hz && !c.dag) return false;
    if ((c.b === "ا" || c.b === "ى") && c.bare && !c.md && !c.dag && i > 0 && cl[i - 1].tn) return false;
    return true;
  }
  // Med harfi mi? (önceki harfin harekesine uygun, harekesiz ا و ي ى ۥ ۦ ya da üstün elif)
  function isMadd(cl, i) {
    const c = cl[i], p = i > 0 ? cl[i - 1] : null;
    if (c.sil || c.wasl) return false;
    if (c.dag) return true;
    if (!p || !(c.bare || (c.md && !c.v && !c.sk && !c.sh))) return false;
    if (c.b === "ا") return p.v === "a" && !p.tn;
    if (c.b === "و" || c.b === "ۥ") return p.v === "u";
    if (c.b === "ي" || c.b === "ۦ") return p.v === "i";
    if (c.b === "ى") return p.v === "i";
    return false;
  }
  const lastSpoken = cl => { for (let i = cl.length - 1; i >= 0; i--) if (spoken(cl, i)) return i; return -1; };
  const firstSpoken = cl => { for (let i = 0; i < cl.length; i++) if (spoken(cl, i)) return i; return -1; };

  function analyze(text, opt = {}) {
    const P = parse(text), W = P.words, R = [], U = [], nW = W.length;
    const add = (r, pos, x) => R.push(Object.assign({ r, p: pos }, x || {}));
    // Emin olunamayan yerler: işaretlenmez, hoca kontrol listesine yazılır (tools/hoca-kontrol.mjs)
    const unsure = (w, i, why) => { U.push({ p: [w, i], why }); return null; };
    const isLastWord = w => w === nW - 1 && !opt.noStop;
    // Sonraki okunan harf (aynı kelimede ya da sonraki kelimede)
    function nextSpoken(w, i) {
      const cl = W[w].cl;
      for (let j = i + 1; j < cl.length; j++) if (spoken(cl, j)) return [w, j];
      if (w + 1 >= nW) return null;
      const n = W[w + 1].cl, f = firstSpoken(n);
      return f < 0 ? null : [w + 1, f];
    }
    // Sonraki kelime vasl hemzesiyle mi başlıyor? (önceki kelimenin son uzun ünlüsü düşer, tenvin kesreyle bağlanır)
    const nextWasl = w => w + 1 < nW && W[w + 1].cl[0].wasl;
    const at = ([w, i]) => W[w].cl[i];
    // Bir harften önce okunan son harekeli harf (lafzatullah için): kelime içinde ya da önceki kelimenin sonu
    function prevVowel(w, i) {
      for (let j = i - 1; j >= 0; j--) { const c = W[w].cl[j]; if (c.v || c.tn) return c.tn ? "i" : c.v; if (!c.wasl && !c.sil && !isMadd(W[w].cl, j)) return null; }
      if (w === 0) return "start";
      const cl = W[w - 1].cl;
      for (let j = cl.length - 1; j >= 0; j--) { const c = cl[j]; if (c.sil) continue; if (isMadd(cl, j) && !c.v) continue; if (c.tn) return "i"; return c.v || null; }
      return null;
    }

    for (let w = 0; w < nW; w++) {
      const cl = W[w].cl, last = lastSpoken(cl), endWord = isLastWord(w);
      // tenvinli üstünle biten son kelime durakta elifle okunur (ivaz): son harf harekeli kalır
      const ivaz = endWord && (() => { const l = cl.length - 1 - [...cl].reverse().findIndex(c => !c.sil); return l > 0 && (cl[l].b === "ا" || cl[l].b === "ى") && cl[l].bare && cl[l - 1].tn === "an"; })();
      // Harf-i tarif lâmı ve lafzatullah konumları
      let tarifL = -1, celal = -1;
      for (let i = 0; i + 1 < cl.length; i++) {
        const c = cl[i], n = cl[i + 1];
        const pre = i === 0 || (i === 1 && "وفبك".includes(cl[0].b) && cl[0].v);
        if (n.b === "ل" && pre && (c.wasl || (c.b === "ل" && c.v === "i" && (i === 0 || "وف".includes(cl[0].b))))) {
          const x = cl[i + 2];
          if (n.sh && x && x.b === "ه" && c.b === "ل") { celal = i + 1; break; } // لِلَّهِ
          if (x && x.b === "ل" && x.sh && cl[i + 3] && cl[i + 3].b === "ه") { celal = i + 2; break; } // ٱللَّه, لِلَّه
          if (n.sk) { tarifL = i + 1; add("lam_kamer", [[w, i + 1]]); }
          else if (n.bare && x && x.sh) { tarifL = i + 1; add("lam_sems", [[w, i + 1], [w, i + 2]]); }
          break;
        }
      }
      if (celal >= 0) {
        const pv = prevVowel(w, cl[celal - 1].b === "ل" && !cl[celal - 1].v ? celal - 1 : celal);
        const pos = cl[celal - 1].b === "ل" && !cl[celal - 1].v ? [[w, celal - 1], [w, celal]] : [[w, celal]];
        if (pv === "a" || pv === "u" || pv === "start") add("celal_kalin", pos);
        else if (pv === "i") add("celal_ince", pos);
        else unsure(w, celal, "Allah lafzından önceki hareke belirlenemedi");
      }

      for (let i = 0; i < cl.length; i++) {
        const c = cl[i];
        if (!spoken(cl, i) && !c.wasl) continue;
        const isEnd = endWord && i === last && !ivaz;
        // --- Nûn-i sâkin ve tenvin ---
        if (c.b === "ن" && c.sk && !isEnd) {
          const nx = nextSpoken(w, i);
          if (nx && THROAT.includes(at(nx).b) || (nx && at(nx).hz)) add("izhar", [[w, i], nx]);
          else unsure(w, i, nx && nx[0] === w ? "Sakin nûndan sonra aynı kelimede boğaz harfi olmayan harf (izhâr-ı mutlak olabilir)" : "Sakin nûndan sonra boğaz harfi yok (sekte ya da durak olabilir)");
        } else if (c.b === "ن" && c.bare && !isEnd) {
          const nx = nextSpoken(w, i);
          if (nx) nunRule(w, i, nx, c.iq);
        }
        if (c.tn && !endWord) {
          // tenvinli harf kelimenin son okunan harfi olmalı (ardından gelen okunmayan elif/ى hariç)
          if (i === last && !nextWasl(w)) { const nx = nextSpoken(w, i); if (nx) nunRule(w, i, nx, c.iq); }
        }
        // --- Mîm-i sâkin ---
        if (c.b === "م" && c.sk && !isEnd) {
          const nx = nextSpoken(w, i);
          if (nx && at(nx).b !== "م" && at(nx).b !== "ب") add("izhar_s", [[w, i], nx]);
        } else if (c.b === "م" && c.bare && !isEnd) {
          const nx = nextSpoken(w, i);
          if (nx && at(nx).b === "ب") add("ihfa_s", [[w, i], nx]);
          else if (nx && at(nx).b === "م" && at(nx).sh) add("idgam_mim", [[w, i], nx]);
        }
        // --- Diğer idğamlar (misleyn, mütecâniseyn, mütekâribeyn) ---
        if (c.bare && !c.sil && !"نماوىيۥۦـٱة".includes(c.b) && i !== tarifL && !(celal >= 0 && i === celal - 1)) {
          const nx = nextSpoken(w, i);
          if (nx && at(nx).sh) {
            const a = c.b, b = at(nx).b, pair = a + b;
            if (a === b) add("idgam_misl", [[w, i], nx]);
            else if (["تد", "دت", "تط", "طت", "ذظ", "ثذ", "بم"].includes(pair)) add("idgam_mutecanis", [[w, i], nx]);
            else if (["لر", "قك"].includes(pair)) add("idgam_mutekarib", [[w, i], nx]);
          }
        }
        // --- Ğunne (şeddeli nûn ve mîm) ---
        if ((c.b === "ن" || c.b === "م") && c.sh) {
          let owned = false;
          if (i === firstSpoken(cl) && w > 0) { const pc = W[w - 1].cl, pl = lastSpoken(pc); if (pl >= 0 && (pc[pl].tn || ((pc[pl].b === "ن" || pc[pl].b === "م") && pc[pl].bare))) owned = true; }
          if (!owned) add("gunne", [[w, i]]);
        }
        // --- Kalkale ---
        if (QALQ.includes(c.b) && !c.sil) {
          if (isEnd) add("kalkale_k", [[w, i]]);
          else if (c.sk) add("kalkale_s", [[w, i]]);
        }
        // --- Râ ---
        if (c.b === "ر") { const r = raRule(w, i, isEnd); if (r) add(r, [[w, i]]); }
        // --- Medler ---
        if (isMadd(cl, i)) maddRule(w, i, endWord && !ivaz, last);
        else if ((c.b === "و" || c.b === "ي") && c.sk && i > 0 && cl[i - 1].v === "a" && endWord && !ivaz && last === i + 1) add("med_lin", [[w, i], [w, i + 1]]);
      }
      // --- Tenvinde vakıf: ivaz medi ---
      if (ivaz) { const l = cl.length - 1 - [...cl].reverse().findIndex(c => !c.sil); add("med_ivaz", [[w, l - 1], [w, l]]); }
    }

    function nunRule(w, i, nx, iqMark) {
      const x = at(nx);
      if (iqMark || x.b === "ب") add("iklab", [[w, i], nx]);
      else if ("ينمو".includes(x.b)) add("idgam_g", [[w, i], nx]);
      else if ("لر".includes(x.b)) add("idgam_bg", [[w, i], nx]);
      else if (THROAT.includes(x.b) || x.hz) add("izhar", [[w, i], nx]);
      else if (!x.wasl) add("ihfa", [[w, i], nx]);
    }
    function raRule(w, i, isEnd) {
      const cl = W[w].cl, c = cl[i], p = i > 0 ? cl[i - 1] : null, pp = i > 1 ? cl[i - 2] : null;
      if (isEnd) { // durakta râ sâkin okunur
        if (/^يَسْرِ$/.test(W[w].t)) return unsure(w, i, "Durakta râ iki türlü okunabilir (sonu düşmüş ي)");
        if (!p) return null;
        if ((p.b === "ي" || p.b === "ى") && (p.sk || isMadd(cl, i - 1))) return "ra_ince";
        if (isMadd(cl, i - 1)) return "ra_kalin"; // ا ya da و med harfi: önce üstün/ötre
        if (p.v === "i") return "ra_ince";
        if (p.v === "a" || p.v === "u") return "ra_kalin";
        if (p.sk && pp) { if (ISTILA.includes(p.b)) return unsure(w, i, "Durakta râ iki türlü okunabilir (مِصْر, قِطْر türü)"); if (pp.v === "i") return "ra_ince"; if (pp.v === "a" || pp.v === "u") return "ra_kalin"; }
        return null;
      }
      if (c.v === "a" || c.v === "u" || c.tn === "an" || c.tn === "un") return "ra_kalin";
      if (c.v === "i" || c.tn === "in") return "ra_ince";
      if (c.sk) {
        if (!p) return null;
        if (p.wasl) return "ra_kalin"; // ٱرْجِعِىٓ: vasl hemzesinin geçici esresi
        if (p.v === "i") { const n = cl[i + 1]; if (n && ISTILA.includes(n.b)) return /^فِرْق/.test(W[w].t) ? unsure(w, i, "Râ iki türlü okunabilir (فِرْق)") : "ra_kalin"; return "ra_ince"; }
        if (p.v === "a" || p.v === "u") return "ra_kalin";
      }
      return null;
    }
    function maddRule(w, i, endWord, last) {
      const cl = W[w].cl, c = cl[i], p = i > 0 ? cl[i - 1] : null;
      const lastInWord = i === last;
      if (lastInWord && nextWasl(w) && !c.dag) return; // vaslde düşer
      // Zamir sılası (ۥ ۦ, ha'dan sonra)
      if ((c.b === "ۥ" || c.b === "ۦ") && p && p.b === "ه") {
        if (endWord && lastInWord) return; // durakta okunmaz
        add(c.md ? "med_sila_t" : "med_sila_k", [[w, i - 1], [w, i]]);
        return;
      }
      const pos = c.dag && c.b !== "ـ" && c.b !== "ى" ? [[w, i]] : [[w, i - 1], [w, i]];
      if (c.md) {
        let n = null; for (let j = i + 1; j < cl.length; j++) if (spoken(cl, j)) { n = cl[j]; break; }
        if (n && n.hz) {
          // "يَـٰٓأَيُّهَا", "هَـٰٓأَنتُمْ", "هَـٰٓؤُلَآءِ": nidâ ve tenbih harfleri ayrı kelime sayılır → munfasıl
          if (i <= 2 && p && (p.b === "ي" || p.b === "ه") && i - 1 === 0 && (c.dag || c.b === "ـ")) add("med_munfasil", pos);
          else add("med_muttasil", pos);
          return;
        }
        if (!n && w + 1 < W.length) { const nx = W[w + 1].cl[firstSpoken(W[w + 1].cl)]; if (nx && nx.hz) { add("med_munfasil", pos); return; } }
        if (n && (n.sk || n.sh)) { add("med_lazim", pos); return; }
        unsure(w, i, endWord && lastInWord ? "Ayet sonunda ٓ işaretli med: sonraki ayete bağlanırsa munfasıl, durulursa tabîî gibi okunur" : "Uzun med işareti var ama türü belirlenemedi"); return;
      }
      if (p && p.hz && !c.dag) { add("med_bedel", pos); return; }
      if (endWord && last === i + 1) { add("med_ariz", pos.concat([[w, i + 1]])); return; }
      add("med_tabii", pos);
    }
    return { words: W, lead: P.lead, rules: R, unsure: U };
  }
  // Fâtiha ve Tevbe dışındaki surelerin ilk ayetinde Tanzil metni besmeleyle başlar: gösterimde ayrı satır olur (metin değişmez)
  function splitBasmala(s, a, text) {
    if (BASMALA && a === 1 && s !== 1 && s !== 9 && text.startsWith(BASMALA + " ")) return { b: BASMALA, t: text.slice(BASMALA.length + 1) };
    return { b: null, t: text };
  }
  return { cluster, parse, analyze, splitBasmala, isMadd, spoken, setBasmala: b => { BASMALA = b; } };
})();
