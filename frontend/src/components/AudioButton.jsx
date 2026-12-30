import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Turtle, Loader2, VolumeX, BadgeCheck, Bot, AlertCircle } from "lucide-react";
import { audioPlan, sourceUrl, claimPlayback } from "@/lib/audio";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const SIZE = { sm: "h-9 w-9", md: "h-12 w-12", lg: "h-20 w-20" };
const ICON = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-9 w-9" };
const SMALL_BTN = "btn-3d flex h-9 w-9 items-center justify-center rounded-xl border-2 border-sky-200 bg-white text-sky-600 hover:bg-sky-50";

export function SatAudioSoon({ testId, className }) {
  const { t } = useAuth();
  return (
    <span data-testid={`${testId}-coming-soon`}
      className={cn("inline-flex items-center gap-1.5 rounded-full border-2 border-dashed border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800", className)}>
      <VolumeX className="h-3.5 w-3.5 shrink-0" /> {t("Santhali audio coming soon", "সাঁওতালি অডিও শীঘ্রই আসছে")}
    </span>
  );
}

function SourceLabel({ plan, variant, testId }) {
  const { t } = useAuth();
  if (plan.kind === "ai") {
    return <span data-testid={`${testId}-label`} className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-bold text-violet-700">
      <Bot className="h-3.5 w-3.5" /> {t("AI voice", "এআই কণ্ঠ")}</span>;
  }
  const extra = [variant?.region, variant?.speaker].filter(Boolean).join(" · ");
  return <span data-testid={`${testId}-label`} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
    <BadgeCheck className="h-3.5 w-3.5" /> {t("Native speaker", "স্থানীয় ভাষাভাষী")}{extra && ` · ${extra}`}</span>;
}

function Variants({ variants, value, onChange, testId }) {
  return (
    <div className="flex flex-wrap gap-1" data-testid={`${testId}-variants`}>
      {variants.map((v, i) => (
        <button key={v.audio_id || i} type="button" onClick={(e) => { e.stopPropagation(); onChange(i); }} data-testid={`${testId}-variant-${i}`}
          className={cn("rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold", i === value ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-600")}>
          {v.region || `Voice ${i + 1}`}
        </button>
      ))}
    </div>
  );
}

function usePlayer(spec, plan, vi, slow, autoPlay) {
  const el = useRef(null);
  const loaded = useRef("");
  const [status, setStatus] = useState("idle");
  const key = `${spec?.lang}|${spec?.text}|${vi}`;

  const audio = () => {
    if (!el.current) {
      const a = new Audio();
      a.onplaying = () => setStatus("playing");
      a.onpause = () => setStatus(a.ended ? "idle" : "paused");
      a.onended = () => setStatus("idle");
      a.onerror = () => setStatus("error");
      el.current = a;
    }
    return el.current;
  };

  const start = async (fromStart, quiet = false) => {
    const a = audio();
    try {
      if (loaded.current !== key) {
        setStatus("loading");
        a.src = await sourceUrl(spec, plan, vi);
        loaded.current = key;
      } else if (fromStart) a.currentTime = 0;
      a.playbackRate = slow ? 0.6 : 1;
      claimPlayback(a);
      await a.play();
    } catch {
      setStatus(quiet ? "idle" : "error");
    }
  };

  useEffect(() => { if (el.current) el.current.playbackRate = slow ? 0.6 : 1; }, [slow]);
  useEffect(() => () => el.current?.pause(), []);
  useEffect(() => {
    if (autoPlay && (plan.kind === "native" || plan.kind === "ai")) start(true, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, key]);

  const toggle = () => (status === "playing" ? el.current.pause() : start(status !== "paused"));
  return { status, toggle, replay: () => start(true) };
}

export function AudioButton({ spec, size = "md", testId = "audio-play-button", showSlow, autoPlay = false, className }) {
  const { t } = useAuth();
  const plan = audioPlan(spec);
  const [vi, setVi] = useState(0);
  const [slow, setSlow] = useState(false);
  const { status, toggle, replay } = usePlayer(spec, plan, vi, slow, autoPlay);
  const full = showSlow ?? size !== "sm";

  if (plan.kind === "none") return null;
  if (plan.kind === "coming_soon") return <SatAudioSoon testId={testId} className={className} />;
  const playing = status === "playing";
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  return (
    <div className={cn("inline-flex flex-wrap items-center gap-2", className)} data-testid={`${testId}-player`}>
      <button type="button" onClick={stop(toggle)} data-testid={testId} data-state={status}
        aria-label={playing ? t("Pause", "থামাও") : t("Play pronunciation", "উচ্চারণ শোনো")}
        title={plan.kind === "ai" ? t("AI voice", "এআই কণ্ঠ") : t("Native speaker recording", "স্থানীয় ভাষাভাষীর রেকর্ডিং")}
        className={cn("btn-3d relative flex items-center justify-center rounded-2xl bg-sky-500 text-white shadow-[0_4px_0_0_#0369a1] hover:bg-sky-600",
          SIZE[size], playing && "ring-4 ring-sky-200", status === "error" && "bg-rose-500 shadow-[0_4px_0_0_#9f1239]")}>
        {status === "loading" ? <Loader2 className={cn(ICON[size], "animate-spin")} /> : status === "error" ? <AlertCircle className={ICON[size]} />
          : playing ? <Pause className={ICON[size]} /> : <Play className={cn(ICON[size], "translate-x-[1px]")} />}
        {!full && plan.kind === "ai" && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-violet-600 px-1 text-[8px] font-black leading-[14px] text-white ring-2 ring-white">AI</span>}
      </button>
      {full && (<>
        <button type="button" onClick={stop(replay)} data-testid={`${testId}-replay`} aria-label={t("Replay", "আবার শোনো")} className={SMALL_BTN}>
          <RotateCcw className="h-4 w-4" />
        </button>
        <button type="button" onClick={stop(() => setSlow((s) => !s))} data-testid={`${testId}-slow`} aria-pressed={slow} aria-label={t("Slow playback", "ধীরে শোনো")}
          className={cn(SMALL_BTN, slow && "border-sky-500 bg-sky-500 text-white hover:bg-sky-600")}>
          <Turtle className="h-4 w-4" />
        </button>
        {plan.kind === "native" && plan.variants.length > 1 && <Variants variants={plan.variants} value={vi} onChange={setVi} testId={testId} />}
        <SourceLabel plan={plan} variant={plan.variants?.[vi]} testId={testId} />
        {status === "error" && <span className="text-xs font-semibold text-rose-600" data-testid={`${testId}-error`}>{t("Audio unavailable right now", "এখন অডিও পাওয়া যাচ্ছে না")}</span>}
      </>)}
    </div>
  );
}
