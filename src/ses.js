// ---------- Ses paketi altyapısı ----------
// Uygulama sessiz çalışır; cihaz TTS'i Kur'an okuması için yetersiz olduğundan kullanılmaz.
// İleride bir ses paketi (ör. bir hâfızın izinli kayıtları) eklenince: app.config.json sesUrl doldurulur,
// sunucuda <sesUrl>index.json bulunur: { "ver": "1", "files": { "<anahtar>": "<dosya yolu>", ... } }.
// Anahtarlar: "besmele", "ayet:<sure>:<ayet>" (besmelesiz), "harf:<harf>", "okunus:<n>" ve bilerek yanlış "okunusY:<n>" (data/okunus.json sırası).
// Paket tools/ses-paketi.mjs ile hâfız kayıtlarından üretilir (docs/ses-kaydi/).
// Paket Ayarlar'dan indirilir, Cache Storage'da (tilmiz-tecvid-ses-v1) durur; dinle düğmeleri yalnızca
// pakette karşılığı olan öğelerde görünür (SES.has).
const SES = (() => {
  // Yerel denemede (localhost) paket tools/serve.mjs üzerinden D:/Tilmiz/tilmiz-tecvid-ses klasöründen gelir
  const LOCAL = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const BASE = LOCAL ? location.origin + "/tilmiz-tecvid-ses/" : "{{SES_URL}}", CACHE = "tilmiz-tecvid-ses-v1";
  let idx = null, audio = null, loaded = false;
  const ok = () => /^https?:\/\//.test(BASE) && (LOCAL || /^https:/.test(BASE)) && typeof caches !== "undefined";
  async function init() {
    if (!ok()) { loaded = true; return; }
    try { const c = await caches.open(CACHE), r = await c.match(BASE + "index.json"); if (r) idx = await r.json(); } catch (e) { idx = null; }
    loaded = true;
  }
  const has = k => !!(idx && idx.files && idx.files[k]);
  // Çalar; wait verilirse kayıt bitince (ya da durdurulunca) çözülür
  // T2: kayıt eksik ya da bozuksa sessiz kalınmaz: onfail (uygulama bir uyarı gösterir)
  const fail = k => { try { if (api.onfail) api.onfail(k); } catch (e) {} return false; };
  async function play(k, wait) {
    if (!has(k)) return false;
    try {
      const c = await caches.open(CACHE), r = await c.match(BASE + idx.files[k]);
      if (!r) return fail(k);
      stop();
      const a = audio = new Audio(URL.createObjectURL(await r.blob()));
      const done = new Promise(res => { a.onended = () => res(true); a.onpause = () => res(a.ended); a.onerror = () => { fail(k); res(false); }; });
      await a.play();
      return wait ? await done : true;
    } catch (e) { return e && e.name === "NotAllowedError" ? false : fail(k); }
  }
  function stop() { if (audio) { try { audio.pause(); } catch (e) {} audio = null; } }
  // Paket bilgisi (indirmeden önce boyutu göstermek için)
  async function info() { if (!ok()) return null; try { const r = await fetch(BASE + "index.json", { cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
  async function install(progress) {
    if (!ok()) throw new Error("Ses paketi adresi yok");
    const c = await caches.open(CACHE);
    const ix = await (await fetch(BASE + "index.json", { cache: "no-store" })).json();
    const files = [...new Set(Object.values(ix.files || {}))];
    // T1: kesilen indirme kaldığı yerden sürer (önbellekte olan dosya yeniden indirilmez; dosya adları içerik özetli); 4 dosya birden
    const have = new Set((await c.keys()).map(r => r.url));
    let n = 0, next = 0;
    const one = async () => { while (next < files.length) { const f = BASE + files[next++]; if (!have.has(f)) { const r = await fetch(f); if (!r.ok) throw new Error(r.status + " " + f); await c.put(f, r); } n++; if (progress) progress(n, files.length); } };
    await Promise.all([one(), one(), one(), one()]);
    // Yeni pakette olmayan eski dosyalar silinir
    const keep = new Set(files.map(f => BASE + f).concat(BASE + "index.json"));
    for (const u of have) if (!keep.has(u)) try { await c.delete(u); } catch (e) {}
    await c.put(BASE + "index.json", new Response(JSON.stringify(ix), { headers: { "Content-Type": "application/json" } }));
    idx = ix;
  }
  async function remove() { idx = null; try { await caches.delete(CACHE); } catch (e) {} }
  // Atıf: paketteki okuyan ve lisans (Ayarlar → Hakkında'da gösterilir)
  const meta = () => idx ? { okuyan: idx.okuyan || "", lisans: idx.lisans || "" } : null;
  const api = { init, has, play, stop, info, install, remove, meta, base: BASE, available: ok, ready: () => !!idx, loaded: () => loaded, onfail: null };
  return api;
})();
