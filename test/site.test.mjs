// Derleme çıktısı: tek dosya ve PWA sitesi
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { root, standaloneHtml, openApp } from "./helpers.mjs";

const site = path.join(root, "dist/site");

test("tek dosya: dış bağlantı yok, yazı tipleri gömülü, yer tutucu kalmadı", () => {
  const h = standaloneHtml();
  assert.doesNotMatch(h, /\{\{[A-Z_]+\}\}/);
  assert.doesNotMatch(h, /<link[^>]+https?:/);
  assert.match(h, /font\/woff2;base64/);
  assert.match(h, /Tanzil/);
});

test("site: index, veri, service worker, manifest, gizlilik ve lisanslar", () => {
  for (const f of ["index.html", "sw.js", "manifest.webmanifest", "privacy.html", "LICENSE", "LICENSE-quran.md", "icons/icon-192.png", "icons/maskable-512.png"]) assert.ok(fs.existsSync(path.join(site, f)), f);
  const idx = fs.readFileSync(path.join(site, "index.html"), "utf8");
  assert.doesNotMatch(idx, /\{\{[A-Z_]+\}\}/);
  const sw = fs.readFileSync(path.join(site, "sw.js"), "utf8");
  assert.doesNotMatch(sw, /__VERSION__|__CORE__/);
  const core = JSON.parse(sw.match(/const CORE = (\[.*\]);/)[1]);
  for (const f of core.filter(f => f !== "./")) assert.ok(fs.existsSync(path.join(site, f)), "önbellek listesinde olmayan dosya: " + f);
  assert.ok(core.some(f => /^data\/quran\.[0-9a-f]+\.json$/.test(f)));
  assert.ok(core.some(f => /^fonts\/amiri-quran-arabic/.test(f)));
  assert.doesNotMatch(fs.readFileSync(path.join(site, "LICENSE-quran.md"), "utf8"), /\{\{/);
});

test("site sürümü veriyi ayrı dosyalardan yükleyip açılır", async () => {
  const idx = fs.readFileSync(path.join(site, "index.html"), "utf8");
  const js = fs.readdirSync(site).find(f => /^app\.[0-9a-f]+\.js$/.test(f));
  // fetch ve script yüklemesini dosya sisteminden karşıla
  const a = openApp({ html: idx, beforeParse(w) {
    w.fetch = async u => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(site, u), "utf8")) });
    const orig = w.document.createElement.bind(w.document);
    w.document.createElement = t => { const el = orig(t); if (t === "script") Object.defineProperty(el, "src", { set(v) { el.textContent = fs.readFileSync(path.join(site, v), "utf8"); } }); return el; };
  } });
  for (let i = 0; i < 50 && !/Hoş geldin/.test(a.text()); i++) await new Promise(r => setTimeout(r, 10));
  assert.ok(js);
  assert.match(a.text(), /Hoş geldin/);
  assert.deepEqual(a.errors, []);
  a.close();
});

test("gizlilik sayfası ve bildirimler bugünkü uygulamayı anlatır: kaldırılan “Ayeti oku” ve ses kaydı yok", () => {
  const p = fs.readFileSync(path.join(site, "privacy.html"), "utf8");
  assert.doesNotMatch(p, /Ayeti oku|Sesimi kaydet|\{\{/);
  for (const re of [/Mikrofon[^.]*kullanılmaz/, /Google yedeklemesi/, /Yedek dosyası/, /Eski adresten/, /ses paketi/i, /Hatırlatma/]) assert.match(p, re);
  assert.doesNotMatch(standaloneHtml(), /Ayeti oku bölümü|getUserMedia|MediaRecorder/);
});
