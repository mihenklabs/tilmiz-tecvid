// ---------- Ses paketi altyapısı ----------
// Uygulama sessiz çalışır; cihaz TTS'i Kur'an okuması için yetersiz olduğundan kullanılmaz.
// İleride bir ses paketi (ör. bir hâfızın izinli kayıtları) eklenince: app.config.json sesUrl doldurulur,
// sunucuda <sesUrl>index.json bulunur: { "ver": "1", "files": { "<anahtar>": "<dosya yolu>", ... } }.
// Anahtarlar: "besmele", "ayet:<sure>:<ayet>" (besmelesiz), "harf:<harf>", "okunus:<n>" ve bilerek yanlış "okunusY:<n>" (data/okunus.json sırası).
// Paket tools/ses-paketi.mjs ile hâfız kayıtlarından üretilir (docs/ses-kaydi/).
// Paket Ayarlar'dan indirilir, Cache Storage'da (tilmiz-tecvid-ses-v1) durur; dinle düğmeleri yalnızca
// pakette karşılığı olan öğelerde görünür (SES.has).
const SES = (() => {
  const BASE = "{{SES_URL}}", CACHE = "tilmiz-tecvid-ses-v1";
  let idx = null, audio = null;
  const ok = () => /^https:\/\//.test(BASE) && typeof caches !== "undefined";
  async function init() {
    if (!ok()) return;
    try { const c = await caches.open(CACHE), r = await c.match(BASE + "index.json"); if (r) idx = await r.json(); } catch (e) { idx = null; }
  }
  const has = k => !!(idx && idx.files && idx.files[k]);
  async function play(k) {
    if (!has(k)) return false;
    try {
      const c = await caches.open(CACHE), r = await c.match(BASE + idx.files[k]);
      if (!r) return false;
      if (audio) audio.pause();
      audio = new Audio(URL.createObjectURL(await r.blob()));
      await audio.play();
      return true;
    } catch (e) { return false; }
  }
  async function install(progress) {
    if (!ok()) throw new Error("Ses paketi adresi yok");
    const c = await caches.open(CACHE);
    const ix = await (await fetch(BASE + "index.json", { cache: "no-store" })).json();
    const files = [...new Set(Object.values(ix.files || {}))];
    for (let i = 0; i < files.length; i++) { await c.add(BASE + files[i]); if (progress) progress(i + 1, files.length); }
    await c.put(BASE + "index.json", new Response(JSON.stringify(ix), { headers: { "Content-Type": "application/json" } }));
    idx = ix;
  }
  async function remove() { idx = null; try { await caches.delete(CACHE); } catch (e) {} }
  // Atıf: paketteki okuyan ve lisans (Ayarlar → Hakkında'da gösterilir)
  const meta = () => idx ? { okuyan: idx.okuyan || "", lisans: idx.lisans || "" } : null;
  return { init, has, play, install, remove, meta, available: ok, ready: () => !!idx };
})();
