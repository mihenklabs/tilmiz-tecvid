// Yerel deneme sunucusu: dist/site'ı sunar. Kullanım: node tools/serve.mjs [port]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/site");
const port = +process.argv[2] || 8095;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".opus": "audio/ogg", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  let base = site;
  // Ses paketinin yerel kopyası (D:/Tilmiz/tilmiz-tecvid-ses): /tilmiz-tecvid-ses/ altında
  const ses = path.resolve(site, "../../../tilmiz-tecvid-ses");
  if (p.startsWith("/tilmiz-tecvid-ses/") && fs.existsSync(ses)) { base = ses; p = p.slice("/tilmiz-tecvid-ses".length); }
  const f = path.join(base, p);
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("404"); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
  res.end(fs.readFileSync(f));
}).listen(port, () => console.log(`http://localhost:${port}/`));
