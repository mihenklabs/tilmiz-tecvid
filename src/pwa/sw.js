// {{APP_NAME}} – çevrimdışı çalışma için önbellek (derlemede sürüm ve dosya listesi doldurulur)
const CACHE = "tecvid-__VERSION__";
const CORE = __CORE__;
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
// Yalnızca uygulamanın eski önbellekleri (tecvid-*) silinir; ses paketi önbelleği (tilmiz-tecvid-ses-v1) korunur
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("tecvid-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Uygulama kapsamı dışındaki dosyalar (ör. /tilmiz-tecvid-ses/ ses paketi) kendi önbelleğinde durur: varsa oradan, yoksa ağdan; kopyalanmaz
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) { e.respondWith(caches.match(req, { ignoreSearch: true }).then(h => h || fetch(req))); return; }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

// ---- Hatırlatmalar (yüklü PWA için en iyi çaba; Android uygulamasında yerel zamanlayıcı kullanılır) ----
// Uygulama 14 günlük planı gönderir; periyodik eşitleme zamanı gelmiş ve 3 saatten eski olmayan en son hatırlatmayı gösterir.
// Veritabanı adı Tilmiz'inkinden ayrıdır (aynı kökendeler).
const idb = (mode, fn) => new Promise((res, rej) => {
  const o = indexedDB.open("tilmiz-tecvid", 1);
  o.onupgradeneeded = () => o.result.createObjectStore("kv");
  o.onerror = () => rej(o.error);
  o.onsuccess = () => { const tx = o.result.transaction("kv", mode), st = tx.objectStore("kv"), r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
});
const kvGet = k => idb("readonly", s => s.get(k));
const kvSet = (k, v) => idb("readwrite", s => s.put(v, k));
self.addEventListener("message", e => {
  if (e.data && e.data.type === "tilmiz-plan") e.waitUntil(kvSet("plan", e.data.plan));
});
async function showDue() {
  const plan = (await kvGet("plan")) || [], shown = (await kvGet("shown")) || [], now = Date.now();
  const due = plan.filter(p => p.at <= now && now - p.at < 3 * 3600e3 && !shown.includes(p.tag)).pop();
  if (!due) return;
  await self.registration.showNotification(due.title, { body: due.body, tag: due.tag, icon: "icons/icon-192.png", badge: "icons/monochrome-192.png", data: { url: due.url } });
  await kvSet("shown", shown.concat(due.tag).slice(-40));
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ type: "shown", tag: due.tag, at: now });
}
self.addEventListener("periodicsync", e => { if (e.tag === "tilmiz-tecvid-remind") e.waitUntil(showDue()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./#dersler", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
