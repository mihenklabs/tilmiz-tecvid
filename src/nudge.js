// ================= DEĞERLENDİRME VE BİLDİRİM HATIRLATMASI (Tilmiz'den uyarlandı) =================
// - Kullanım süresi: ekran açıkken ve son 2 dakikada dokunulduysa her dakika S.use bir artar.
// - Değerlendirme: yalnızca Play sürümünde, 60 dakikadan sonra bir kez. Android uygulaması Google'ın
//   uygulama içi değerlendirme penceresini destekliyorsa (yerel köprü "caps" ile bildirir) bitiş ekranında
//   doğrudan o açılır; Google kuralı gereği önüne soru ya da düğme konmaz. Desteklemiyorsa bir kez kart
//   çıkar, düğme Play Store sayfasını açar (yıldız ve yorum orada).
// - Bildirim izni: izin yoksa üç günde bir ana ekranda kart; "Bir daha gösterme" ile kalıcı kapanır.
// - Diğer Tilmiz uygulamaları: Ayarlar'da her zaman; 3 saat kullanımdan sonra bir kez (bir gün) ana ekranda kart,
//   değerlendirme kartının çıktığı gün çıkmaz. Liste derlemede kök sitenin uygulamalar.json'undan gelir (tools/build.mjs).

const USE_REVIEW = 60;      // dk (Tilmiz ile aynı: 1 saat kullanımdan sonra bir kez)
const NQ_EVERY = 3;         // gün
const PLAY_ID = "{{PACKAGE_ID}}";
const APPS = {{DIGER_APPS}};
const USE_PROMO = 180;      // dk
let lastTouch = 0, natCaps = {};
document.addEventListener("pointerdown", () => { lastTouch = Date.now(); }, { capture: true, passive: true });
document.addEventListener("keydown", () => { lastTouch = Date.now(); }, { capture: true });
function useTick(now = Date.now()) {
  if (document.visibilityState === "hidden" || now - lastTouch > 120000) return;
  S.use = (S.use || 0) + 1;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
}
setInterval(useTick, 60000);

// Play (TWA) sürümü mü: yerel köprü bağlandıysa ya da uygulama android-app:// ile açıldıysa (bir kez görülünce saklanır)
function isPlay() {
  if (!S.twa && (natPort || /^android-app:\/\//.test(document.referrer || ""))) { S.twa = 1; save(); }
  return !!S.twa;
}
const daysSince = d => d ? dayOff(new Date(d + "T12:00"), new Date()) : Infinity;

// Yerel uygulama yeteneklerini bildirir: {"type":"caps","review":1}
function natCapsMsg(d) { if (d && d.type === "caps") natCaps = d; }

function reviewDue() {
  return !IN_CLAUDE && !(S.rv && S.rv.done) && (S.use || 0) >= USE_REVIEW && isPlay();
}
// Bitiş ekranında çağrılır: yerel pencere varsa doğrudan açar (bir kez)
function reviewNative() {
  if (!reviewDue() || !natCaps.review || !natPort) return false;
  try { natPort.postMessage(JSON.stringify({ type: "tilmiz-review" })); } catch (e) { return false; }
  S.rv = { done: 1, d: dayStr(), how: "native" }; save();
  return true;
}
function reviewCardOn() {
  if (!reviewDue() || natCaps.review) return false;
  const rv = S.rv = S.rv || {};
  if (!rv.d) { rv.d = dayStr(); save(); }
  if (rv.d !== dayStr()) { rv.done = 1; save(); return false; } // tek sefer: gösterildiği gün geçince bir daha yok
  return true;
}
function notifState() { return "Notification" in window ? Notification.permission : "unsupported"; }
function notifCardOn() {
  if (IN_CLAUDE || !remSupported() || S.set.rem === "off" || !LES.some(passed)) return false;
  const p = notifState(); if (p === "granted" || p === "unsupported") return false;
  const q = S.nq = S.nq || {};
  if (q.off || q.h === dayStr()) return false;
  if (q.s !== dayStr()) { if (daysSince(q.s) < NQ_EVERY) return false; q.s = dayStr(); save(); }
  return true;
}
function promoCardOn() {
  if (IN_CLAUDE || !APPS.length || (S.use || 0) < USE_PROMO || reviewDue() || (S.rv && S.rv.d === dayStr())) return false;
  const ap = S.ap = S.ap || {};
  if (ap.done) return false;
  if (!ap.d) { ap.d = dayStr(); save(); }
  if (ap.d !== dayStr()) { ap.done = 1; save(); return false; } // tek sefer
  return true;
}
const appLinks = () => `<div class="apps">${APPS.map(a => `<a class="app" href="${a.url}" target="_blank" rel="noopener" style="--ac:${a.color}"><span class="ai" lang="ar">${a.icon ? `<img src="${a.icon}" alt="" loading="lazy" width="48" height="48" onerror="this.parentNode.classList.add('noimg');this.remove()">` : ""}<span class="aa">${a.ar}</span></span><span><b>${esc(a.name)}</b><small>${esc(a.tagline)}</small></span></a>`).join("")}</div>`;
function appsBox() {
  if (IN_CLAUDE || !APPS.length) return "";
  return `<div class="set"><h3>Diğer Tilmiz uygulamaları</h3><p>Aynı ailenin ücretsiz ve reklamsız uygulamaları.</p>${appLinks()}</div>`;
}
function nudgeCard() {
  if (reviewCardOn()) return `<section class="nudge" id="rvCard"><b>⭐ {{APP_NAME}}’i değerlendir</b>
    <p>Bir süredir {{APP_NAME}} ile çalışıyorsun. Yıldızın ve yorumun Play Store’da görünür; başka öğrencilerin uygulamayı bulmasına ve bizim onu geliştirmemize yardım eder.</p>
    <div class="row"><a class="btn primary" id="rvGo" href="intent://details?id=${PLAY_ID}#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=${encodeURIComponent("https://play.google.com/store/apps/details?id=" + PLAY_ID)};end" rel="noopener">Play Store’da puan ver</a><button class="btn" id="rvNo">Şimdi değil</button></div></section>`;
  if (notifCardOn()) {
    const den = notifState() === "denied";
    return `<section class="nudge" id="nqCard"><b>🔔 Hatırlatmaları aç</b>
    <p>${den ? notifPath() + " Sonra hatırlatmalar gelir." : "Genelde çalıştığın saatten biraz önce günde en çok bir kısa hatırlatma gönderelim; serin bozulmasın, okuman ilerlesin. Telefon izin isteyecek: “İzin ver”i seç."}</p>
    <div class="row">${den ? `<button class="btn" id="nqLater">Tamam</button>` : `<button class="btn primary" id="nqGo">İzin ver</button><button class="btn" id="nqLater">Sonra</button>`}</div>
    <div class="links"><button class="linkbtn" id="nqOff">Bir daha gösterme</button></div></section>`;
  }
  if (promoCardOn()) return `<section class="nudge" id="apCard"><b>🌱 Diğer Tilmiz uygulamaları</b>
    <p>{{APP_NAME}} ile çalışmayı sevdiysen ailemizin diğer uygulamalarını da dene; hepsi ücretsiz ve reklamsız.</p>${appLinks()}
    <div class="row"><button class="btn" id="apNo">Kapat</button></div></section>`;
  return "";
}
function bindNudge(redraw) {
  const ap = $("#apNo"); if (ap) ap.onclick = () => { S.ap = Object.assign(S.ap || {}, { done: 1 }); save(); redraw(); };
  app.querySelectorAll("#apCard a.app").forEach(x => x.addEventListener("click", () => { S.ap = Object.assign(S.ap || {}, { done: 1, how: "open" }); save(); }));
  const g = $("#rvGo"); if (g) g.onclick = () => { S.rv = Object.assign(S.rv || {}, { done: 1, how: "store" }); save(); setTimeout(redraw, 300); };
  const n = $("#rvNo"); if (n) n.onclick = () => { S.rv = Object.assign(S.rv || {}, { done: 1, how: "no" }); save(); redraw(); };
  const a = $("#nqGo"); if (a) a.onclick = async () => { const ok = await askNotif(); if (ok) toast("Hatırlatmalar açıldı."); else (S.nq = S.nq || {}).h = dayStr(); save(); redraw(); };
  const l = $("#nqLater"); if (l) l.onclick = () => { (S.nq = S.nq || {}).h = dayStr(); save(); redraw(); };
  const o = $("#nqOff"); if (o) o.onclick = () => { (S.nq = S.nq || {}).off = 1; save(); toast("Tamam, bir daha sormayacağım. Ayarlar → Hatırlatmalar’dan açabilirsin."); redraw(); };
}
