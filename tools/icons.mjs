// Uygulama simgelerini (PNG) üretir: koyu mavi zemin üzerinde sekiz köşeli yıldız (۞ hizb işaretinden esinli) ve ortada nokta.
// Bağımlılık yok: pikseller 4×4 örneklemeyle çizilir, PNG zlib ile yazılır. Kullanım: node tools/icons.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "src/pwa/icons");
fs.mkdirSync(out, { recursive: true });
const BG = [0x23, 0x41, 0x5F], FG = [0xF1, 0xEF, 0xE9], AC = [0x3B, 0xB0, 0x8F];
// sekiz köşeli yıldız: iki üst üste kare (biri 45° dönük)
const inSq = (x, y, r, rot) => { const c = Math.cos(rot), s = Math.sin(rot); const u = x * c + y * s, v = -x * s + y * c; return Math.abs(u) <= r && Math.abs(v) <= r; };
function shade(x, y, scale, round, mono) { // x,y ∈ [-1,1]
  if (round) { const rr = 0.22, ax = Math.abs(x), ay = Math.abs(y); if (ax > 1 - rr && ay > 1 - rr && Math.hypot(ax - (1 - rr), ay - (1 - rr)) > rr) return null; }
  const X = x / scale, Y = y / scale;
  const outer = inSq(X, Y, 0.62, 0) || inSq(X, Y, 0.62, Math.PI / 4);
  const inner = inSq(X, Y, 0.47, 0) || inSq(X, Y, 0.47, Math.PI / 4);
  if (mono) return (outer && !inner) || Math.hypot(X, Y) < 0.2 ? [255, 255, 255] : null;
  if (Math.hypot(X, Y) < 0.2) return AC;
  if (outer && !inner) return FG;
  return BG;
}
function png(size, scale, round, mono) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const x = ((px + (sx + 0.5) / 4) / size) * 2 - 1, y = ((py + (sy + 0.5) / 4) / size) * 2 - 1, c = shade(x, y, scale, round, mono);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
      }
      const o = py * (size * 4 + 1) + 1 + px * 4, n = a / 255 || 1;
      raw[o] = r / n; raw[o + 1] = g / n; raw[o + 2] = b / n; raw[o + 3] = a / 16;
    }
  }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(out, "icon-192.png"), png(192, 1, true));
fs.writeFileSync(path.join(out, "icon-512.png"), png(512, 1, true));
fs.writeFileSync(path.join(out, "maskable-512.png"), png(512, 0.72, false));
fs.writeFileSync(path.join(out, "monochrome-192.png"), png(192, 1, false, true));
console.log(fs.readdirSync(out).join(" "));
