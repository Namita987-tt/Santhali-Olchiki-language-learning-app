import { api, fileUrl } from "./api";

const aiCache = new Map();
let active = null;

export function claimPlayback(el) {
  if (active && active !== el) active.pause();
  active = el;
}

export function stopAll() {
  active?.pause();
}

export function aiVoiceUrl(text, lang) {
  const key = `${lang}|${text}`;
  if (!aiCache.has(key)) {
    aiCache.set(key, api.post("/audio/tts", { text, lang })
      .then((r) => fileUrl(r.data.file_id))
      .catch((e) => { aiCache.delete(key); throw e; }));
  }
  return aiCache.get(key);
}

// Santhali plays only verified native-speaker recordings. English/Bengali: native recording first, else a labelled AI voice.
export function audioPlan(spec) {
  if (!spec || !spec.text) return { kind: "none" };
  const variants = spec.variants || [];
  if (variants.length) return { kind: "native", variants };
  if (spec.lang === "sat") return { kind: "coming_soon" };
  return { kind: "ai" };
}

export async function sourceUrl(spec, plan, idx = 0) {
  if (plan.kind === "native") return fileUrl((plan.variants[idx] || plan.variants[0]).file_id);
  if (plan.kind === "ai") return aiVoiceUrl(spec.text, spec.lang);
  return null;
}

let ctx;
export function sfx(kind, enabled = true) {
  if (!enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === "correct" ? [660, 880] : kind === "wrong" ? [311, 233] : [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === "wrong" ? "triangle" : "sine";
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.22);
    });
  } catch {
    /* audio not available */
  }
}
