import { fileUrl } from "./api";

let voices = [];
const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
function loadVoices() { voices = synth?.getVoices() || []; }
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

const PREFS = { en: ["en-in", "en-gb", "en-us", "en"], bn: ["bn-in", "bn-bd", "bn"], sat: ["hi-in", "en-in", "en"] };

function pickVoice(lang) {
  for (const p of PREFS[lang] || PREFS.en) {
    const v = voices.find((x) => (x.lang || "").replace("_", "-").toLowerCase().startsWith(p));
    if (v) return v;
  }
  return null;
}

export const ttsSupported = () => !!synth;
let current = null;

export function stopAll() {
  synth?.cancel();
  if (current) { current.pause(); current = null; }
}

export function speak({ text, lang = "en", rate = 1, onEnd }) {
  if (!synth || !text) { onEnd?.(); return false; }
  stopAll();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice(lang);
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === "bn" ? "bn-IN" : "en-IN";
  u.rate = rate;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  synth.speak(u);
  return true;
}

export function playUrl(url, { rate = 1, onEnd } = {}) {
  stopAll();
  const a = new Audio(url);
  a.playbackRate = rate;
  a.onended = () => onEnd?.();
  a.onerror = () => onEnd?.();
  current = a;
  a.play().catch(() => onEnd?.());
  return a;
}

// spec: { lang: 'sat'|'en'|'bn', text, roman, file_id }
export function playAudioSpec(spec, { rate = 1, onEnd } = {}) {
  if (!spec) return null;
  if (spec.file_id) { playUrl(fileUrl(spec.file_id), { rate, onEnd }); return "recording"; }
  if (spec.lang === "sat") { speak({ text: spec.roman || spec.text, lang: "sat", rate: rate * 0.85, onEnd }); return "approx"; }
  speak({ text: spec.text, lang: spec.lang, rate, onEnd });
  return "tts";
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
