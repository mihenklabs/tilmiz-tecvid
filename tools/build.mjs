// Derleme: src/ + data/ → dist/
//   dist/<repo>.html : tek dosya (her şey gömülü, yazı tipleri dahil; çevrimdışı açılır)
//   dist/site/       : PWA (GitHub Pages / Play için; veri ve yazı tipleri ayrı dosyalarda, service worker önbelleği otomatik sürümlenir)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const r = p => path.join(root, p);
const read = p => fs.readFileSync(r(p), "utf8");
const hash = s => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);
const cfg = JSON.parse(read("app.config.json"));
const pkgVersion = JSON.parse(read("package.json")).version;
export const DATA_ORDER = ["quran", "kurallar", "ornekler", "dersler", "vakif", "okunus", "sozluk", "elifba"];
export const DATA_LAZY = ["mushaf"]; // Mushaf sekmesi açılınca yüklenir (Kur’an’ın tamamı)
// src/tecvid.js (çözümleyici) ve src/ses.js (ses paketi) uygulamadan önce eklenir
const MODS = ["tecvid", "ses", "mastery", "progress", "notify", "nudge", "app"]; // mastery ve progress: Tilmiz ailesi ortak modülleri (Osmanlıca 60423ca, değiştirmeden kopyalanır)

export function loadParts() {
  const tpl = read("src/index.html");
  const css = read("src/style.css");
  const js = MODS.map(m => read(`src/${m}.js`)).join("\n");
  const data = {};
  for (const k of [...DATA_ORDER, ...DATA_LAZY]) data[k] = JSON.stringify(JSON.parse(read("data/" + k + ".json")));
  const fontCss = fs.existsSync(r("src/fonts/fonts.css")) ? read("src/fonts/fonts.css") : "";
  return { tpl, css, js, data, fontCss };
}
// Diğer Tilmiz uygulamaları: yalnızca kök sitenin listesi (Tilmiz deposundaki src/root/uygulamalar.json);
// bu uygulama kendini çıkarır. Önce yerel kopya (TILMIZ_ROOT ya da D:/ElifBe), yoksa GitHub'dan; ikisi de yoksa liste boş kalır.
async function otherApps() {
  let list = null;
  for (const f of [process.env.TILMIZ_ROOT && path.join(process.env.TILMIZ_ROOT, "src/root/uygulamalar.json"), "D:/ElifBe/src/root/uygulamalar.json"].filter(Boolean))
    if (!list && fs.existsSync(f)) try { list = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
  if (!list) try { const r = await fetch("https://raw.githubusercontent.com/mihenklabs/tilmiz/main/src/root/uygulamalar.json"); if (r.ok) list = await r.json(); } catch (e) {}
  if (!list) { console.warn("uyarı: uygulamalar.json okunamadı; Diğer Tilmiz uygulamaları boş"); return []; }
  return list.filter(a => a.repo !== cfg.repo) // kendini repo alanına göre çıkarır (Tilmiz'deki gibi)
    .map(a => { const url = a.url || `https://${cfg.githubUser}.github.io/${a.repo}/`; return { name: a.name, ar: a.ar, color: a.color, tagline: a.tagline, url, icon: a.icon ? new URL(a.icon, url).href : url + "icons/icon-192.png" }; });
}
const DIGER_APPS = JSON.stringify(await otherApps());
const names = s => s.replaceAll("{{DIGER_APPS}}", DIGER_APPS).replaceAll("{{APP_NAME}}", cfg.name).replaceAll("{{APP_SHORT}}", cfg.shortName).replaceAll("{{DEV_NAME}}", cfg.developer)
  .replaceAll("{{GITHUB_USER}}", cfg.githubUser).replaceAll("{{REPO}}", cfg.repo).replaceAll("{{TAGLINE}}", cfg.tagline).replaceAll("{{PACKAGE_ID}}", cfg.packageId)
  .replaceAll("{{SES_URL}}", cfg.sesUrl || "").replaceAll("{{CONTACT_EMAIL}}", cfg.contactEmail || "").replaceAll("{{VERSION}}", pkgVersion);
const fill = (tpl, head, scripts) => tpl.replace("<!-- @head -->\n", head).replace("<!-- @scripts -->\n", scripts);
const safe = s => s.replace(/<\/(script)/gi, "<\\/$1");

export function buildStandalone(p = loadParts()) {
  // yazı tipleri data: adresiyle gömülür (üçüncü taraf isteği yok)
  const fonts = p.fontCss.replace(/url\(fonts\/([^)]+)\)/g, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(r("src/fonts/" + f)).toString("base64")})`);
  const head = `<style>\n${fonts}${p.css}</style>\n`;
  const dataTags = [...DATA_ORDER, ...DATA_LAZY].map(k => `<script type="application/json" id="${k}">${safe(p.data[k])}</script>\n`).join("");
  return names(fill(p.tpl, head, dataTags + `<script>\n${p.js}</script>\n`));
}

// Uygulamanın adresi: kendi GitHub organizasyonunun kökü (app.config.json siteUrl); eski proje sayfası geçiş süresince aynı sürümü yayınlar
const SITE_URL = cfg.siteUrl || `https://${cfg.githubUser}.github.io/${cfg.repo}/`;
export function buildSite(out = r("dist/site"), p = loadParts()) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const files = [];
  const emit = (rel, content) => { rel = rel.replace(/\\/g, "/"); const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); files.push(rel); return rel; };
  const dataUrls = {};
  for (const k of DATA_ORDER) dataUrls[k] = emit(`data/${k}.${hash(p.data[k])}.json`, p.data[k]);
  const lazyUrls = {}; for (const k of DATA_LAZY) lazyUrls[k] = emit(`data/${k}.${hash(p.data[k])}.json`, p.data[k]);
  const jsName = emit(`app.${hash(p.js + pkgVersion)}.js`, names(p.js));
  if (p.fontCss) for (const f of fs.readdirSync(r("src/fonts"))) if (/\.(woff2|txt)$/.test(f)) emit("fonts/" + f, fs.readFileSync(r("src/fonts/" + f)));
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const pwa = r("src/pwa");
  for (const f of walk(pwa)) {
    const rel = path.relative(pwa, f);
    if (rel === "sw.js") continue;
    const buf = fs.readFileSync(f);
    emit(rel, /\.(html|webmanifest|md|json)$/.test(rel) ? names(buf.toString("utf8")) : buf);
  }
  emit("LICENSE", fs.readFileSync(r("LICENSE")));
  emit("LICENSE-quran.md", names(read("data/LICENSE-quran.md")));
  const boot = `<script>
(function () {
  var U = ${JSON.stringify(dataUrls)}, D = window.__TT_DATA = {}; window.__TT_LAZY = ${JSON.stringify(lazyUrls)};
  Promise.all(Object.keys(U).map(function (k) { return fetch(U[k]).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { D[k] = j; }); }))
    .then(function () { var s = document.createElement("script"); s.src = ${JSON.stringify(jsName)}; document.body.appendChild(s); })
    .catch(function () { var a = document.getElementById("app"); if (a) a.innerHTML = '<p class="sub" style="padding-top:40px;text-align:center">Veriler yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.</p>'; });
})();
if ("serviceWorker" in navigator) window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
</script>
`;
  const siteUrl = SITE_URL;
  const desc = "Türkçe konuşanlar için ücretsiz, reklamsız tecvid öğrenme: mahreçler, sıfatlar, nûn ve mîm kuralları, medler, kalkale, vakıf; ayetlerde kuralı bulma ve renkli okuma.";
  const head = `<meta name="theme-color" content="${cfg.themeColor}">
<meta name="description" content="${desc}">
<link rel="canonical" href="${siteUrl}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-192.png">
${Object.values(dataUrls).map(u => `<link rel="preload" href="${u}" as="fetch" crossorigin="anonymous">\n`).join("")}<link rel="preload" href="${jsName}" as="script">
<style>\n${p.fontCss}${p.css}</style>\n`;
  emit("index.html", names(fill(p.tpl, head, boot)));
  const version = hash(files.slice().sort().map(f => f + ":" + hash(fs.readFileSync(path.join(out, f)))).join("|"));
  const core = ["./", ...files.filter(f => !/\.(md|txt)$/.test(f) && f !== "LICENSE")];
  // Digital Asset Links: TWA bu kökeni Play uygulamasına bağlar (yalnızca kökte çalışır; service worker önbelleğine girmez)
  fs.mkdirSync(path.join(out, ".well-known"), { recursive: true });
  fs.writeFileSync(path.join(out, ".well-known/assetlinks.json"), JSON.stringify([{ relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.use_as_origin"], target: { namespace: "android_app", package_name: cfg.packageId, sha256_cert_fingerprints: cfg.fingerprints || [] } }], null, 2) + "\n");
  emit("sw.js", names(read("src/pwa/sw.js")).replace("__VERSION__", version).replace("__CORE__", JSON.stringify(core)));
  return { out, files, version };
}

// Android (TWA) yapılandırması: D:/Tilmiz/Android/bw/gen.mjs bununla Gradle projesini üretir (bkz. tools/android/README.md).
// İmza anahtarı depoda tutulmaz; imza derleme sırasında ortam değişkenleriyle verilir.
export function buildTwa(out = r("dist/twa/twa-manifest.json")) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const base = SITE_URL, host = new URL(base).host; // 20 Ara: kendi kökeni (tilmiz-tecvid.github.io), uygulama kökte
  const [maj, min = 0, pat = 0] = pkgVersion.split(".").map(Number);
  const m = {
    packageId: cfg.packageId, host, name: cfg.name, launcherName: cfg.shortName,
    display: "standalone", orientation: "portrait", themeColor: cfg.themeColor, themeColorDark: "#13181D",
    navigationColor: cfg.themeColor, navigationColorDark: "#13181D", navigationDividerColor: cfg.themeColor, navigationDividerColorDark: "#13181D",
    backgroundColor: "#F1EFE9", enableNotifications: true, splashScreenFadeOutDuration: 300, startUrl: new URL(base).pathname,
    iconUrl: base + "icons/icon-512.png", maskableIconUrl: base + "icons/maskable-512.png", monochromeIconUrl: base + "icons/icon-192.png",
    webManifestUrl: base + "manifest.webmanifest", fallbackType: "customtabs",
    appVersion: pkgVersion, appVersionCode: maj * 10000 + min * 100 + pat,
    features: {}, enableSiteSettingsShortcut: true, isChromeOSOnly: false, isMetaQuest: false, minSdkVersion: 24,
    signingKey: { path: "../../tilmiz-imza/tilmiz-upload.keystore", alias: "tilmiz" },
    generatorApp: "bubblewrap-cli", shortcuts: [], additionalTrustedOrigins: [], retainedBundles: [], fingerprints: [],
  };
  fs.writeFileSync(out, JSON.stringify(m, null, 2) + "\n");
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildTwa();
  fs.mkdirSync(r("dist"), { recursive: true });
  fs.writeFileSync(r("dist/" + cfg.repo + ".html"), buildStandalone());
  const s = buildSite();
  const size = f => (fs.statSync(f).size / 1024).toFixed(0) + " KB";
  console.log("dist/" + cfg.repo + ".html", size(r("dist/" + cfg.repo + ".html")));
  console.log("dist/site/", s.files.length, "dosya, sürüm", s.version);
}
