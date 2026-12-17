// Veri dosyaları: Kur'an metninin kaynağı, ders alıntıları, kurallar, harfler, vakıf işaretleri
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadTJ, readData, root } from "./helpers.mjs";

const { Q, ayah } = loadTJ();
const KR = readData("kurallar"), DRS = readData("dersler"), VKF = readData("vakif"), OKN = readData("okunus"), SOZ = readData("sozluk");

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

const N = s => s.normalize("NFD");
const found = (ref, words) => { const t = ayah(ref); if (!t) return false; const toks = t.split(" "), want = words.split(" ").map(N); return toks.some((_, i) => want.every((w, j) => N(toks[i + j] || "") === w)); };

test("ders, okunuş ve sözlük metinlerindeki [[sure:ayet|kelime]] alıntıları Tanzil metninde birebir bulunur", () => {
  let n = 0;
  const texts = [...DRS.dersler.flatMap(L => L.adim.map(t => [L.id, t])), ...OKN.map(o => ["okunus", o.q]), ...SOZ.map(t => ["sozluk", t[3]])];
  for (const [id, s] of texts) for (const m of s.matchAll(/\[\[([\d:]+)\|([^\]]+)\]\]/g)) { assert.ok(found(m[1], m[2]), `${id}: ${m[1]} ${m[2]}`); n++; }
  assert.ok(n > 80);
});

test("dersler, birimler ve kurallar tutarlı; kural adı soran elle yazılmış soru yok", () => {
  const ids = new Set(DRS.dersler.map(L => L.id)), grp = new Set(DRS.gruplar.map(g => g[0])), rules = new Set(KR.map(r => r.id));
  assert.equal(ids.size, DRS.dersler.length);
  const SPEC = /^(ex(:[a-z_]+)?|harf:[؀-ۿ]+|kalin2?|okunus|nunharf|lamharf|vakifson|vakif:(medine|turkiye)|elfb?:[؀-ۿ]+|ebic:|hece:|hrk:|isr:(sukun|sedde|tenvin|med|sil))$/;
  for (const L of DRS.dersler) {
    assert.ok(grp.has(L.g), L.id); assert.ok(L.adim.length >= 2, L.id); assert.ok(L.units.length >= 1, L.id);
    assert.equal(L.sor, undefined, L.id);
    for (const u of L.units) { assert.match(u, SPEC, L.id + " " + u); const m = u.match(/^ex:(.+)$/); if (m) assert.ok(rules.has(m[1]), u); }
    if (L.units.includes("okunus")) assert.ok(OKN.some(o => o.d === L.id), L.id + " okunuş yok");
    if (L.units.includes("ex")) assert.ok(KR.some(r => r.ders === L.id), L.id + " örnek kuralı yok");
  }
  for (const r of KR) { assert.ok(ids.has(r.ders), r.id); assert.ok(r.sec.every(x => rules.has(x) && x !== r.id), r.id); }
});

test("okunuş soruları: doğru seçenek yanlışlardan ayrı, ders geçerli", () => {
  const ids = new Set(DRS.dersler.map(L => L.id));
  for (const o of OKN) { assert.ok(ids.has(o.d), o.q); assert.ok(o.o.length >= 1 && !o.o.includes(o.r), o.q); assert.equal(new Set(o.o).size, o.o.length, o.q); assert.ok(o.n, o.q); }
  assert.ok(OKN.length >= 30);
});

test("sözlük: terimler tek, açıklamalı", () => {
  assert.ok(SOZ.length >= 25);
  assert.equal(new Set(SOZ.map(t => t[0])).size, SOZ.length);
  for (const t of SOZ) { assert.ok(t[1] && t[2], t[0]); }
});

test("vakıf işaretleri: anlamlar ayrı, sekte örnekleri metinde", () => {
  for (const set of ["medine", "turkiye"]) assert.equal(new Set(VKF[set].map(v => v.m)).size, VKF[set].length);
  for (const [ref, w] of VKF.sekte) { const t = Q.x[ref] || Q.s[ref.split(":")[0]][+ref.split(":")[1] - 1]; assert.ok(t.normalize("NFD").includes((w + " ۜ").normalize("NFD")), ref); }
});
