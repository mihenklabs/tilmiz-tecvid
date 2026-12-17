"""Ayet kayıtlarında kelime zamanları: Whisper small (CPU) kelime zaman damgaları + Tanzil kelimeleriyle hizalama.
Kullanım: <python> tools/ses-kelime.py <ham-klasörü>   (girdi: <ham>/kelime-liste.json, <ham>/ayet/ayet_SSS_AAA.wav; çıktı: <ham>/kelime-zaman.json)
Gerekenler: transformers, torch, scipy (Tilmiz'in .venv-tts ortamı). Önceki elle düzeltmeler (ok: true) korunur."""
import json, re, sys, difflib
from pathlib import Path
import numpy as np, scipy.io.wavfile, scipy.signal
from transformers import pipeline

ham = Path(sys.argv[1]); L = json.loads((ham / "kelime-liste.json").read_text(encoding="utf-8"))
zf = ham / "kelime-zaman.json"; Z = json.loads(zf.read_text(encoding="utf-8")) if zf.exists() else {}
def norm(s):
    s = re.sub(r"[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]", "", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return re.sub(r"[^ء-ي]", "", s)
asr = pipeline("automatic-speech-recognition", model="openai/whisper-small", device="cpu", chunk_length_s=25, stride_length_s=4)
def load(f):
    sr, x = scipy.io.wavfile.read(f); x = x.astype(np.float32); x = x.mean(1) if x.ndim > 1 else x
    if np.abs(x).max() > 1.5: x /= 32768
    return sr, x
def snap(x, sr, t, w=0.15):  # en sessiz 20 ms penceresine kaydır
    a, b = max(0, int((t - w) * sr)), min(len(x), int((t + w) * sr)); h = int(0.02 * sr)
    if b - a <= h: return t
    e = np.convolve(x[a:b] ** 2, np.ones(h), "valid"); return (a + int(np.argmin(e)) + h // 2) / sr
by = {}
for it in L: by.setdefault(it["ref"], []).append(it)
for ref, items in by.items():
    if all(Z.get(i["key"], {}).get("ok") for i in items): continue
    s, a = map(int, ref.split(":")); f = ham / "ayet" / f"ayet_{s:03d}_{a:03d}.wav"
    if not f.exists(): print("yok", f); continue
    sr, x = load(f); dur = len(x) / sr
    y = scipy.signal.resample_poly(x, 16000, sr).astype(np.float32)
    r = asr({"raw": y, "sampling_rate": 16000}, return_timestamps="word", generate_kwargs={"language": "arabic", "task": "transcribe"})
    hw = [(norm(c["text"]), c["timestamp"][0], c["timestamp"][1] if c["timestamp"][1] is not None else dur) for c in r["chunks"] if c["timestamp"][0] is not None]
    hw = [h for h in hw if h[0]]
    tw = [norm(w) for w in items[0]["kelimeler"]]
    # karakter düzeyinde hizalama: Tanzil kelimelerinin karakter aralıkları ↔ Whisper kelimelerinin zamanları
    T = "".join(tw); H = "".join(h[0] for h in hw)
    hchar = []  # her Whisper karakteri için (başlangıç, bitiş) zamanı
    for w, t0, t1 in hw:
        n = len(w); hchar += [(t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n) for k in range(n)]
    tmap = [None] * len(T)
    for blk in difflib.SequenceMatcher(None, T, H, autojunk=False).get_matching_blocks():
        for k in range(blk.size): tmap[blk.a + k] = hchar[blk.b + k]
    pos = 0; wt = []
    for w in tw:
        ts = [tmap[pos + k] for k in range(len(w)) if tmap[pos + k]]; cov = len(ts) / max(1, len(w))
        wt.append((ts[0][0], ts[-1][1], cov) if ts else (None, None, 0)); pos += len(w)
    # eşleşmeyen kelimeler: komşulardan doğrusal ara değer
    for i, (t0, t1, c) in enumerate(wt):
        if t0 is None:
            prev = next((wt[j][1] for j in range(i - 1, -1, -1) if wt[j][1] is not None), 0.0)
            nxt = next((wt[j][0] for j in range(i + 1, len(wt)) if wt[j][0] is not None), dur)
            wt[i] = (prev, nxt, 0)
    for it in items:
        if Z.get(it["key"], {}).get("ok"): continue
        t0, t1 = wt[it["a"]][0], wt[it["b"]][1]; cov = min(c for _, _, c in wt[it["a"]:it["b"] + 1])
        st = max(0.0, snap(x, sr, t0 - 0.08)); en = min(dur, snap(x, sr, t1 + 0.12))
        Z[it["key"]] = {"ref": ref, "f": it["f"], "t": it["t"], "start": round(st, 2), "end": round(en, 2), "guven": round(cov, 2), "ok": False}
    print(ref, " ".join(f"{it['t']}:{Z[it['key']]['start']}-{Z[it['key']]['end']}({Z[it['key']]['guven']})" for it in items), flush=True)
    zf.write_text(json.dumps(Z, ensure_ascii=False, indent=1), encoding="utf-8")
print("bitti", len(Z))
