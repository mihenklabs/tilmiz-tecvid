# Tilmiz Tecvid: Play'e yüklenecek imzalı .aab (ve telefonda denemek için .apk) üretir.
# Şifre yalnızca bu pencerede sorulur, hiçbir dosyaya yazılmaz.
# Kullanım (PowerShell, depo klasöründe):  powershell -ExecutionPolicy Bypass -File tools\android\aab.ps1
# İmza: Tilmiz'in yükleme anahtarı (D:\Tilmiz\tilmiz-imza\tilmiz-upload.keystore, takma ad tilmiz) kullanılır.
# Sürüm: package.json "version"dan gelir (1.2.3 → versionCode 10203); her Play yüklemesinden önce artır.
param(
  [string]$Keystore = "D:\Tilmiz\tilmiz-imza\tilmiz-upload.keystore",
  [string]$Alias = "tilmiz",
  [string]$Project = "D:\Tilmiz\Android\tilmiz-tecvid-twa"
)
$ErrorActionPreference = "Stop"
$env:JAVA_HOME = "D:\Tilmiz\Android\jdk-17.0.21.1+2"
$env:GRADLE_USER_HOME = "D:\Tilmiz\Android\gradle-home"
$keytool = Join-Path $env:JAVA_HOME "bin\keytool.exe"
$repo = Split-Path (Split-Path $PSScriptRoot)
if (-not (Test-Path $Keystore)) { throw "İmza anahtarı bulunamadı: $Keystore" }

# Sürümü derleme yapılandırmasından al ve Android projesine yaz
& "C:\Program Files\nodejs\node.exe" (Join-Path $repo "tools\build.mjs") | Out-Null
$tw = Get-Content (Join-Path $repo "dist\twa\twa-manifest.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$g = Join-Path $Project "app\build.gradle"
$txt = [IO.File]::ReadAllText($g)
$txt = $txt -replace 'versionCode \d+', ("versionCode " + $tw.appVersionCode) -replace 'versionName "[^"]*"', ('versionName "' + $tw.appVersion + '"')
[IO.File]::WriteAllText($g, $txt)
Write-Host ("Sürüm " + $tw.appVersion + " (" + $tw.appVersionCode + ")") -ForegroundColor Cyan

# Yerel hatırlatma köprüsünü projeye ekle (tekrar çalıştırmak güvenli)
& "C:\Program Files\nodejs\node.exe" (Join-Path $repo "tools\android\integrate.mjs") $Project
if ($LASTEXITCODE -ne 0) { throw "integrate.mjs başarısız" }

$sec = Read-Host "İmza anahtarı şifresi (Tilmiz'deki ile aynı)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try {
  $env:TILMIZ_KS_PASS = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  $env:TILMIZ_KEYSTORE = $Keystore
  $env:TILMIZ_KEY_ALIAS = $Alias
  Push-Location $Project
  try { & .\gradlew.bat --no-daemon bundleRelease assembleRelease; if ($LASTEXITCODE -ne 0) { throw "gradle başarısız" } }
  finally { Pop-Location }
}
finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Remove-Item Env:TILMIZ_KS_PASS, Env:TILMIZ_KEYSTORE, Env:TILMIZ_KEY_ALIAS -ErrorAction SilentlyContinue
}
# İmza doğrulaması: AAB'de imza dosyası var mı, imzalayan sertifika yükleme anahtarı mı?
$aab = "$Project\app\build\outputs\bundle\release\app-release.aab"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($aab)
$signed = @($zip.Entries | Where-Object { $_.FullName -match '^META-INF/.+\.(RSA|DSA|EC)$' }).Count -gt 0
$zip.Dispose()
if (-not $signed) { throw "AAB imzalı değil (META-INF imza dosyası yok). Şifre ve anahtar yolunu kontrol et." }
$expect = "9E:45:DC:7D:18:F3:66:8C:0E:12:9D:B0:57:CF:5F:C6:FA:2A:31:C8:E1:D0:74:BA:9D:53:95:B9:72:44:E4:E9"
$ErrorActionPreference = "Continue"  # keytool uyarıları stderr'e yazar; betiği durdurmasın
$cert = "" + (& $keytool -printcert -jarfile $aab 2>$null | Select-String "SHA256:" | Select-Object -First 1)
$ErrorActionPreference = "Stop"
if ($cert -notmatch [regex]::Escape($expect)) { throw "AAB beklenmeyen bir anahtarla imzalanmış: $cert" }
Write-Host "İmza doğrulandı (yükleme anahtarı 9E:45…E4:E9)." -ForegroundColor Green

$out = Join-Path $repo "dist\twa"
New-Item -ItemType Directory -Force $out | Out-Null
Copy-Item "$Project\app\build\outputs\bundle\release\app-release.aab" "$out\tilmiz-tecvid.aab" -Force
Copy-Item "$Project\app\build\outputs\apk\release\app-release.apk" "$out\tilmiz-tecvid.apk" -Force
Write-Host "`nHazır: $out\tilmiz-tecvid.aab (Play'e yüklenecek)" -ForegroundColor Green
