// Veri dosyaları: Kur'an metninin kaynağı, ders alıntıları, kurallar, harfler, vakıf işaretleri
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadTJ, readData, root } from "./helpers.mjs";

const { Q, ayah } = loadTJ();
const KR = readData("kurallar"), DRS = readData("dersler"), HRF = readData("harfler"), VKF = readData("vakif");

test("Kur'an metni: Tanzil Uthmani 1.1, telif bloğu ve sure adları", () => {
  assert.equal(Q.src.ver, "Tanzil Quran Text (Uthmani, Version 1.1)");
  assert.match(Q.src.notice, /PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK/);
  assert.match(Q.src.notice, /CHANGING IT IS NOT ALLOWED/);
  assert.equal(Q.s[1].length, 7); assert.equal(Q.s[114].length, 6); assert.equal(Q.s[78].length, 40);
  for (const s of [...Object.keys(Q.s), ...Object.keys(Q.x).map(r => r.split(":")[0])]) assert.ok(Q.names[s], "ad yok: " + s);
  assert.ok(fs.existsSync(path.join(root, "data/LICENSE-quran.md")));
});

test("Tanzil kaynak dosyası yerelde varsa: data/quran.json satırları birebir aynı", { skip: !fs.existsSync(path.join(root, "kaynak/tanzil-uthmani-1.1.txt")) }, () => {
  const A = {};
  for (const l of fs.readFileSync(path.join(root, "kaynak/tanzil-uthmani-1.1.txt"), "utf8").split(/\r?\n/)) { const m = l.match(/^(\d+)\|(\d+)\|(.*)$/); if (m) A[m[1] + ":" + m[2]] = m[3]; }
  for (const s in Q.s) Q.s[s].forEach((t, k) => assert.equal(t, A[s + ":" + (k + 1)]));
  for (const r in Q.x) assert.equal(Q.x[r], A[r]);
});

test("ders metinlerindeki [[sure:ayet|kelime]] alıntıları Tanzil metninde birebir bulunur", () => {
  const N = s => s.normalize("NFD");
  let n = 0;
  for (const L of DRS.dersler) for (const s of L.adim) for (const m of s.matchAll(/\[\[([\d:]+)\|([^\]]+)\]\]/g)) {
    const t = ayah(m[1]); assert.ok(t, "ayet yok: " + m[1]);
    const toks = t.split(" "), want = m[2].split(" ").map(N);
    assert.ok(toks.some((_, i) => want.every((w, j) => N(toks[i + j] || "") === w)), `${L.id}: ${m[1]} ${m[2]}`);
    n++;
  }
  assert.ok(n > 60);
});

test("dersler ve kurallar tutarlı", () => {
  const ids = new Set(DRS.dersler.map(L => L.id)), grp = new Set(DRS.gruplar.map(g => g[0])), rules = new Set(KR.map(r => r.id));
  assert.equal(ids.size, DRS.dersler.length);
  for (const L of DRS.dersler) {
    assert.ok(grp.has(L.g), L.id); assert.ok(L.adim.length >= 2, L.id);
    for (const q of L.sor || []) { assert.ok(q.o.length >= 1, q.q); assert.ok(!q.o.includes(q.a), q.q); assert.equal(new Set(q.o).size, q.o.length, q.q); }
  }
  for (const r of KR) {
    assert.ok(ids.has(r.ders), r.id);
    assert.ok(r.sec.length >= 1 && r.sec.every(x => rules.has(x) && x !== r.id), r.id);
    assert.equal(new Set(KR.filter(x => x.ad === r.ad)).size, 1, "aynı ad: " + r.ad);
  }
});

test("harfler: 28 harf, her biri geçerli bir mahreçte; sıfat grupları harf listesinden", () => {
  const L = "ءبتثجحخدذرزسشصضطظعغفقكلمنهوي";
  assert.equal(HRF.harf.length, 28);
  assert.deepEqual(new Set(HRF.harf.map(h => h[0])), new Set(L));
  const mh = new Set(HRF.mahrec.map(m => m.n));
  assert.equal(mh.size, 17);
  for (const h of HRF.harf) assert.ok(mh.has(h[2]), h[0]);
  for (const s of HRF.sifat) for (const ch of s.h) assert.ok(L.includes(ch), s.id + " " + ch);
  // bilinen gruplar
  assert.equal(HRF.sifat.find(s => s.id === "kalkale").h, "قطبجد");
  assert.equal(HRF.sifat.find(s => s.id === "istila").h.length, 7);
  assert.equal(HRF.sifat.find(s => s.id === "hems").h.length, 10);
});

test("vakıf işaretleri: anlamlar ayrı, sekte örnekleri metinde", () => {
  for (const set of ["medine", "turkiye"]) assert.equal(new Set(VKF[set].map(v => v.m)).size, VKF[set].length);
  for (const [ref, w] of VKF.sekte) { const t = Q.x[ref] || Q.s[ref.split(":")[0]][+ref.split(":")[1] - 1]; assert.ok(t.normalize("NFD").includes((w + " ۜ").normalize("NFD")), ref); }
});
