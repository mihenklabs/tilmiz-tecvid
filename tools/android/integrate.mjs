// Bubblewrap'in ürettiği TWA projesine yerel hatırlatma köprüsünü (android/) ekler. Tekrar çalıştırmak güvenlidir.
// Tilmiz'deki (ElifBe/tools/android/integrate.mjs) araçtan uyarlandı: widget yok, kısayollar Dersler/Antrenman/Gelişim değil
// (simge kaynağı yok); tarayıcı izi olan “Site settings” kısayolu kapatılır.
// Kullanım: node tools/android/integrate.mjs <proje-klasörü>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const PKG_PATH = "java/io/github/mihenklabs/tilmiztecvid";

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
function patch(file, edits) {
  let s = fs.readFileSync(file, "utf8");
  for (const [marker, anchor, insert] of edits) {
    if (s.includes(marker)) continue; // zaten eklenmiş
    if (!s.includes(anchor)) throw new Error(`${path.basename(file)}: "${anchor.trim().slice(0, 60)}" bulunamadı (Bubblewrap şablonu değişmiş olabilir)`);
    s = s.replace(anchor, insert(anchor));
  }
  fs.writeFileSync(file, s);
}

// Site adresi (dist/twa/twa-manifest.json, app.config.json siteUrl): TWA host, başlangıç yolu ve Digital Asset Links kaynağı her seferinde eşitlenir
// (20 Ara: uygulama kendi kökenine taşındı, https://tilmiz-tecvid.github.io/). Android yedeği paket adına bağlı olduğu için kökenden bağımsızdır.
function syncHost(proj) {
  const tw = JSON.parse(fs.readFileSync(path.join(root, "dist/twa/twa-manifest.json"), "utf8"));
  const g = path.join(proj, "app/build.gradle");
  let t = fs.readFileSync(g, "utf8");
  t = t.replace(/hostName: '[^']*'/, `hostName: '${tw.host}'`).replace(/launchUrl: '[^']*'/, `launchUrl: '${tw.startUrl}'`);
  fs.writeFileSync(g, t);
  const sx = path.join(proj, "app/src/main/res/values/strings.xml");
  if (fs.existsSync(sx)) fs.writeFileSync(sx, fs.readFileSync(sx, "utf8").replace(/(\\"site\\": \\")https:\/\/[^\\]+(\\")/, `$1https://${tw.host}$2`));
}
export function integrate(proj) {
  syncHost(proj);
  const app = path.join(proj, "app/src/main"), pkgDir = path.join(app, PKG_PATH);
  if (!fs.existsSync(path.join(pkgDir, "LauncherActivity.java"))) throw new Error("LauncherActivity.java yok: paket adı ya da proje klasörü yanlış");
  copyDir(path.join(root, "android/src/main/java"), path.join(app, "java"));
  // Uyarlanabilir simge: Bubblewrap'in beyaz zeminli şablonu yerine yeşil zemin + harf + temalı simge (monochrome) katmanları
  copyDir(path.join(root, "android/src/main/res"), path.join(app, "res"));

  // 1) LauncherActivity: postMessage köprüsü (açılış ekranı ve yedek davranış Bubblewrap'te kalır)
  patch(path.join(pkgDir, "LauncherActivity.java"), [
    ["import io.github.mihenklabs.tilmiztecvid.reminders.PlanBridge;", "import android.os.Bundle;\n",
      a => a + "\nimport androidx.browser.customtabs.CustomTabsCallback;\nimport com.google.androidbrowserhelper.trusted.TwaLauncher;\nimport io.github.mihenklabs.tilmiztecvid.reminders.PlanBridge;\n"],
    ["private PlanBridge planBridge;", "    @Override\n    protected void onCreate(",
      a => `    // Tecvid: web sayfasından hatırlatma planını alan postMessage köprüsü (tools/android/integrate.mjs)
    private PlanBridge planBridge;

    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        if (planBridge == null) planBridge = new PlanBridge(this, super.getCustomTabsCallback());
        return planBridge;
    }

    @Override
    protected TwaLauncher createTwaLauncher() {
        TwaLauncher launcher = super.createTwaLauncher();
        getCustomTabsCallback();
        planBridge.setLauncher(launcher);
        return launcher;
    }

` + a],
  ]);

  // 2) Manifest: bildirim izni, açılışta yeniden kurma izni, alıcılar, postMessage hizmeti
  patch(path.join(app, "AndroidManifest.xml"), [
    ["android.permission.POST_NOTIFICATIONS", "<application",
      a => '<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>\n    ' + a],
  ]);
  patch(path.join(app, "AndroidManifest.xml"), [
    ["android.permission.RECEIVE_BOOT_COMPLETED", '<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>',
      a => a + '\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>'],
    ["androidx.browser.customtabs.PostMessageService", "    </application>",
      a => `        <!-- Chrome postMessage kanalı için bağlandığı hizmet (PlanBridge) -->
        <service android:name="androidx.browser.customtabs.PostMessageService" android:exported="true" />
` + a],
    [".reminders.ReminderReceiver", "    </application>",
      a => `        <!-- Tecvid hatırlatmaları (tools/android/integrate.mjs) -->
        <receiver android:name=".reminders.ReminderReceiver" android:exported="false" />
        <receiver android:name=".reminders.BootReceiver" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
` + a],
  ]);

  // 3) Kısayol menüsünde İngilizce "Site settings" (tarayıcı izi) çıkmasın; Play uygulama içi değerlendirme kitaplığı
  patch(path.join(proj, "app/build.gradle"), [
    ["enableSiteSettingsShortcut: 'false'", "enableSiteSettingsShortcut: 'true',", () => "enableSiteSettingsShortcut: 'false',"],
    ["com.google.android.play:review", "dependencies {\n", a => a + "    implementation 'com.google.android.play:review:2.0.2'\n"],
  ]);

  // 4) Yayın imzası: anahtar ve şifre depoda değil, ortam değişkenlerinde (tools/android/aab.ps1 sorar)
  patch(path.join(proj, "app/build.gradle"), [
    ["TILMIZ_KEYSTORE", "    buildTypes {\n        release {\n",
      a => `    signingConfigs {
        release {
            if (System.getenv("TILMIZ_KEYSTORE")) {
                storeFile file(System.getenv("TILMIZ_KEYSTORE"))
                storePassword System.getenv("TILMIZ_KS_PASS")
                keyAlias System.getenv("TILMIZ_KEY_ALIAS") ?: "tilmiz"
                keyPassword System.getenv("TILMIZ_KEY_PASS") ?: System.getenv("TILMIZ_KS_PASS")
            }
        }
    }
` + a + `            if (System.getenv("TILMIZ_KEYSTORE")) signingConfig signingConfigs.release
`],
  ]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error("Kullanım: node tools/android/integrate.mjs <proje-klasörü>"); process.exit(1); }
  integrate(path.resolve(process.argv[2]));
  console.log("Hatırlatma köprüsü eklendi.");
}
