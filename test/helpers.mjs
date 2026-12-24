// jsdom ile uygulamayı açan yardımcılar
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(fs.readFileSync(path.join(root, "app.config.json"), "utf8"));
const standalonePath = path.join(root, "dist", cfg.repo + ".html");
let cachedHtml = null;
export const standaloneHtml = () => (cachedHtml ??= fs.readFileSync(standalonePath, "utf8"));
export const readData = name => JSON.parse(fs.readFileSync(path.join(root, "data", name + ".json"), "utf8"));

/** Çözümleyiciyi (src/tecvid.js) Node'da yükler; besmele Tanzil metninden ayarlanır. */
export function loadTJ() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "src/tecvid.js"), "utf8") + ";this.TJ=TJ", ctx);
  const Q = readData("quran"); ctx.TJ.setBasmala(Q.s[1][0]);
  const ayah = ref => { const [s, a] = ref.split(":").map(Number); const t = (Q.s[s] && Q.s[s][a - 1]) || Q.x[ref]; return t && ctx.TJ.splitBasmala(s, a, t).t; };
  return { TJ: ctx.TJ, Q, ayah };
}

/**
 * Uygulamayı açar. state verilirse localStorage'a önceden yazılır.
 * Dönen nesne: { window, document, errors, $, $$, ev(kod), click(seçici), go(sekme), text(), close() }
 */
export function openApp({ state, hash = "", url = "https://tecvid.test/", html = standaloneHtml(), beforeParse } = {}) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on("error", (...a) => errors.push(a.map(String).join(" ")));
  const dom = new JSDOM(html, {
    url: url + (hash ? "#" + hash : ""),
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      if (state) w.localStorage.setItem("tilmiz-tecvid-v1", JSON.stringify(state));
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.confirm = () => true;
      w.addEventListener("error", e => errors.push(String(e.error && e.error.stack || e.message)));
      w.addEventListener("unhandledrejection", e => errors.push("unhandled: " + String(e.reason && e.reason.stack || e.reason)));
      if (beforeParse) beforeParse(w);
    },
  });
  const { window } = dom;
  const document = window.document;
  return {
    window, document, errors,
    $: s => document.querySelector(s),
    $$: s => [...document.querySelectorAll(s)],
    ev: code => window.eval(code),
    click(sel) {
      const el = typeof sel === "string" ? document.querySelector(sel) : sel;
      if (!el) throw new Error("bulunamadı: " + sel);
      el.click();
      return el;
    },
    go(tab) { window.location.hash = tab; window.dispatchEvent(new window.HashChangeEvent("hashchange")); },
    text: () => document.getElementById("app").textContent,
    close() { window.close(); },
  };
}

/** Verilen dersleri açılmış (ve isteğe bağlı geçilmiş) sayan bir durum. */
export function lessonState(ids, passed = false) {
  const ls = {};
  for (const id of ids) ls[id] = passed ? { r: 1, b: 8 } : { r: 1 };
  return { v: 1, t: Date.now(), ls };
}
