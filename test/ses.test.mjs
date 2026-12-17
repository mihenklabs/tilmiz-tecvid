// Hâfız kaydı listesi ve ses paketi aracı; ses paketi varken dinleme soruları
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { recordingList } from "../tools/ses-liste.mjs";
import { buildPack, keyOf } from "../tools/ses-paketi.mjs";
import { openApp } from "./helpers.mjs";

test("kayıt listesi: besmele, Fâtiha + Amme'nin bütün ayetleri ve alıştırma ayetleri, okunuşlar, harfler; dosya adları tek ve anahtara çevrilir", () => {
  const { rows } = recordingList();
  assert.equal(new Set(rows.map(r => r.f)).size, rows.length);
  assert.equal(rows.filter(r => r.f.startsWith("ayet_")).length, 7 + 564 + 20); // + alıştırmalardaki 20 tek ayet (Amme dışı)
  assert.equal(rows.filter(r => r.f.startsWith("harf_")).length, 28);
  for (const r of rows) { assert.ok(keyOf(r.f), r.f); assert.ok(r.ar && r.how, r.f); }
  assert.equal(keyOf("ayet_113_002"), "ayet:113:2");
  assert.equal(keyOf("okunus_009_yanlis"), "okunusY:9");
  assert.equal(keyOf("harf_002"), "harf:ب");
  assert.equal(keyOf("rastgele"), null);
  // ilk ayetler besmelesiz okunur
  assert.ok(!rows.find(r => r.f === "ayet_112_001").ar.startsWith("بِسْمِ"));
});

test("ses paketi aracı: tanınan dosyalar pakete girer, tanınmayan ve eksikler raporlanır", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ses-")), out = path.join(dir, "out");
  for (const f of ["besmele.m4a", "ayet_112_001.m4a", "AYET_112_002.mp3", "harf_018.ogg", "okunus_001_yanlis.m4a", "deneme.m4a", "not.txt"]) fs.writeFileSync(path.join(dir, f), "ses:" + f);
  const { count, report } = buildPack(dir, out, { okuyan: "Deneme", lisans: "CC BY 4.0", ffmpeg: false });
  assert.equal(count, 5);
  const idx = JSON.parse(fs.readFileSync(path.join(out, "index.json"), "utf8"));
  assert.equal(idx.okuyan, "Deneme");
  for (const k of ["besmele", "ayet:112:1", "ayet:112:2", "harf:ع", "okunusY:1"]) { assert.ok(idx.files[k], k); assert.ok(fs.existsSync(path.join(out, idx.files[k])), k); }
  assert.deepEqual(report.tanınmayan, ["deneme.m4a"]);
  assert.ok(report.eksik[1].includes("ayet_001_001"));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("ses paketi varken: okunuş derslerine dinleyerek ayırt etme sorusu eklenir, dinleme düğmeleri görünür", () => {
  const a = openApp({ state: { v: 2, welcomed: 1 } });
  assert.equal(a.ev("lessonUnits(LES[LIDX.nun3]).some(u => u.key.startsWith('dn:'))"), false);
  a.ev("SES.has = k => true");
  const units = a.ev("lessonUnits(LES[LIDX.nun3])");
  assert.ok([...units].some(u => u.key.startsWith("dn:")));
  a.ev("startQuiz({ title: 't', gen: () => dinleQ(OKN.find(o => o.d === 'nun3')), back: () => {} }); view = 'dersler'; render()");
  assert.equal(a.$$('.qcard [data-ses^="okunus"]').length, 2);
  const right = a.ev("gq.cur.q.opts.findIndex(o => o.ok)");
  a.click(`[data-qo="${right}"]`);
  assert.equal(a.ev("gq.right"), 1);
  assert.ok(a.$("#qNext"), "dinleme sorusunda otomatik geçilmez");
  a.close();
});
