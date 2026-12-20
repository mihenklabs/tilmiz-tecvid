// ================= GELİŞİM TABLOSU (Tilmiz ailesi ortak modülü) =================
// Osmanlıca ve Tecvid'in Gelişim ekranı: dersler ve ilerleme tek tabloda. Uygulamaya özgü kod içermez; iki parçadır:
//  1) Veri katmanı Progress.build(sections, MS): DOM kullanmaz. Uygulama yalnızca başlık ve ders listesini verir:
//       sections = [{ id, title, desc?, lessons: [{ id, title, state, keys }], keys? }]
//       state: "done" (tamamlandı) | "skip" (atlandı) | "started" (başlandı) | "open" (açık) | "locked" (kilitli)
//       keys:  o derste sorulan maddelerin ustalık anahtarları (mastery.js); section.keys: derse bağlı olmayan ek maddeler
//     Dönen satırlar: { id, title, desc, done, skip, total, m: özet, lessons: [{ id, title, state, m }] }
//     m = MS.summary(...) → { known: öğrenildi, learning: çalışılıyor, due: tekrar zamanı, fresh, total, pct }
//  2) İnce görünüm Progress.render(rows, { fold, esc, extra }): her başlık bir açılır satır (fold, uygulamanınki);
//     özet satırında “x/y ders tamamlandı” ve pratikle oturma; içinde ders listesi. extra(id) başlığın içine ek HTML koyar.
//     Ders adları satır kırarak yazılır (dar ekranda ve %200 yazıda birbirine girmez); CSS sınıfları .pg*.
const Progress = (() => {
  const STATE = { done: "Tamamlandı", skip: "Atlandı", started: "Başlandı", open: "Başlanmadı", locked: "Kilitli" };
  const uniq = a => [...new Set(a)];
  function build(sections, MS) {
    return sections.map(s => {
      const lessons = s.lessons.map(l => ({ id: l.id, title: l.title, state: l.state, m: l.keys && l.keys.length ? MS.summary(uniq(l.keys)) : null }));
      const keys = uniq(s.lessons.flatMap(l => l.keys || []).concat(s.keys || []));
      return { id: s.id, title: s.title, desc: s.desc || "", done: lessons.filter(l => l.state === "done").length, skip: lessons.filter(l => l.state === "skip").length,
        total: lessons.length, m: keys.length ? MS.summary(keys) : null, lessons };
    });
  }
  // Bütün başlıkların ustalık özeti (aynı madde birden çok derste geçebilir; satır özetleri toplanmaz, anahtarlar birleştirilir)
  function overall(sections, MS) { const keys = uniq(sections.flatMap(s => s.lessons.flatMap(l => l.keys || []).concat(s.keys || []))); return keys.length ? MS.summary(keys) : null; }
  const mtxt = m => !m ? "" : !m.known && !m.learning ? "Pratik henüz başlamadı" : `${m.known} öğrenildi · ${m.learning} çalışılıyor${m.due ? ` · ${m.due} tekrar zamanı` : ""}`;
  const meter = m => m ? `<div class="meter pgm" title="${m.pct}%"><i style="width:${m.pct}%"></i></div>` : "";
  function render(rows, { fold, esc, extra = () => "" }) {
    return rows.map(r => fold("p-" + r.id,
      `<span class="pgh"><b>${esc(r.title)}</b><small><span class="hl">${r.done}/${r.total}</span> ders tamamlandı${r.skip ? ` · ${r.skip} atlandı` : ""}${r.m ? ` · ${esc(mtxt(r.m))}` : ""}</small>${meter(r.m)}</span>`,
      `<div class="pgbody">${r.desc ? `<p class="note mut">${esc(r.desc)}</p>` : ""}<ul class="pgl">${r.lessons.map(l => `<li class="pgr st-${l.state}"><span class="pgt">${l.state === "done" ? "✓ " : ""}${esc(l.title)}</span><span class="pgs">${esc(STATE[l.state] || "")}${l.m && (l.m.known || l.m.learning) ? ` · ${esc(mtxt(l.m))}` : ""}</span>${l.m && (l.m.known || l.m.learning) ? meter(l.m) : ""}</li>`).join("")}</ul>${extra(r.id)}</div>`)).join("");
  }
  return { build, overall, render, mtxt, STATE };
})();
