// Ses paketine giren her kaydın işlenmesi (tek yerde): baş ve sondaki sessizlik kırpılır, ses düzeyi eşitlenir.
// ses-paketi.mjs paketi bununla üretir; ses-kontrol.mjs önizlemede aynısını çalar (dinlenen = pakete giren).
export const FILTRE = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.2,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.3,areverse,loudnorm=I=-18:TP=-2";
