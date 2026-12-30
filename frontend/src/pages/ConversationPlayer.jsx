import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { X, Eye, EyeOff, Loader2, RotateCcw, Mic, VolumeX } from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { sfx } from "@/lib/audio";
import { useAuth } from "@/context/AuthContext";
import { Character, charImg } from "@/components/Character";
import { AudioButton } from "@/components/AudioButton";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const shuffle = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

function LineText({ l, isSat, showMeaning, big }) {
  const { lang } = useAuth();
  const meaning = isSat ? (lang === "bn" ? l.bengali || l.english : l.english || l.bengali) : l.bengali;
  return (<>
    {isSat ? <p className={cn("font-olchiki font-bold leading-snug", big ? "text-2xl" : "text-xl")}>{l.santali}</p> : <p className={cn("font-bold", big ? "text-lg" : "text-base")}>{l.english}</p>}
    {isSat && l.roman && <p className="text-sm font-semibold italic opacity-80">{l.roman}</p>}
    {showMeaning && meaning && <p className={cn("text-sm opacity-75", (lang === "bn" || !isSat) && "font-bengali")}>{meaning}</p>}
  </>);
}

function Bubble({ l, isSat, showMeaning, idx }) {
  const jili = l.speaker === "jili";
  return (
    <div className={cn("anim-pop flex items-end gap-2", !jili && "flex-row-reverse")} data-testid={`speak-line-${idx}`}>
      {jili && <img src={charImg("jili", "neutral")} alt="Jili" className="h-11 w-11 shrink-0 rounded-full border-2 border-emerald-200 bg-emerald-50 object-contain" />}
      <div className={cn("max-w-[80%] space-y-0.5 rounded-3xl px-4 py-3", jili ? "rounded-bl-md border-2 border-emerald-200 bg-white text-emerald-950" : "rounded-br-md bg-sky-500 text-white")}>
        <LineText l={l} isSat={isSat} showMeaning={showMeaning} />
        {jili && !isSat && <div className="pt-1.5"><AudioButton spec={{ lang: "en", text: l.english, variants: [] }} size="sm" testId={`speak-line-audio-${idx}`} /></div>}
      </div>
    </div>
  );
}

function Choices({ line, isSat, showMeaning, onPick, idx }) {
  const { t } = useAuth();
  const opts = useMemo(() => shuffle(line.options.map((o, i) => ({ ...o, i }))), [line]);
  const [wrong, setWrong] = useState([]);
  const pick = (o) => {
    if (o.correct) return onPick(o, wrong.length === 0);
    setWrong((w) => [...w, o.i]);
    onPick(null, false);
  };
  return (
    <div className="space-y-2" data-testid="speak-choices">
      <p className="text-sm font-black uppercase tracking-wider text-stone-500">{wrong.length ? t("Not quite. Try another reply.", "ঠিক হয়নি। আরেকটি উত্তর বেছে নাও।") : t("What do you say?", "তুমি কী বলবে?")}</p>
      {opts.map((o) => (
        <button key={o.i} onClick={() => pick(o)} disabled={wrong.includes(o.i)} data-testid={`speak-option-${idx}-${o.i}`}
          className={cn("btn-3d w-full rounded-2xl border-2 px-4 py-3 text-left shadow-[0_4px_0_0_#e7e5e4]",
            wrong.includes(o.i) ? "anim-shake border-rose-300 bg-rose-50 text-rose-800 opacity-70" : "border-stone-200 bg-white text-stone-900 hover:border-sky-300 hover:bg-sky-50")}>
          <LineText l={o} isSat={isSat} showMeaning={showMeaning} big />
        </button>
      ))}
    </div>
  );
}

function Finished({ conv, score, onAgain }) {
  const { t, tx, patchUser } = useAuth();
  const [res, setRes] = useState(null);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    confetti({ particleCount: 100, spread: 75, origin: { y: 0.35 }, colors: ["#15803d", "#eab308", "#c2410c", "#ffffff"] });
    api.post(`/conversations/${conv.conversation_id}/complete`, score).then(({ data }) => {
      setRes(data);
      patchUser({ xp_total: data.xp_total, streak: data.streak });
    }).catch((e) => toast.error(formatApiError(e)));
  }, [conv, score, patchUser]);
  return (
    <div className="anim-pop flex flex-col items-center gap-4 rounded-[2rem] border-2 border-emerald-200 bg-white p-6 text-center" data-testid="speak-finished">
      <Character name="jili" mood="celebrate" size="lg" />
      <h2 className="font-display text-2xl font-bold text-stone-900">{t("Great talk!", "দারুণ কথা হলো!")}</h2>
      <p className="text-stone-700" data-testid="speak-score">{t(`You chose ${score.correct} of ${score.total} replies right on the first try in “${tx(conv.title)}”.`, `“${tx(conv.title)}”-এ ${score.total}টির মধ্যে ${score.correct}টি উত্তর প্রথমবারেই ঠিক হয়েছে।`)}</p>
      {res ? <span className="rounded-full bg-amber-100 px-4 py-1.5 font-black text-amber-800" data-testid="speak-xp">+{res.xp_gained} XP</span> : <Loader2 className="h-5 w-5 animate-spin text-stone-400" />}
      <div className="grid w-full gap-2 sm:grid-cols-3">
        <button onClick={onAgain} className="flex items-center justify-center gap-2 rounded-2xl border-2 border-stone-200 px-4 py-3 font-bold text-stone-700 hover:bg-stone-50" data-testid="speak-again-button"><RotateCcw className="h-4 w-4" /> {t("Talk again", "আবার কথা বলো")}</button>
        <Link to="/speaking" className="flex items-center justify-center gap-2 rounded-2xl border-2 border-stone-200 px-4 py-3 font-bold text-stone-700 hover:bg-stone-50" data-testid="speak-practice-link"><Mic className="h-4 w-4" /> {t("Practise saying it", "বলা অনুশীলন করো")}</Link>
        <Link to="/speak" className="btn-3d flex items-center justify-center rounded-2xl bg-emerald-600 px-4 py-3 font-bold text-white shadow-[0_4px_0_0_#065f46] hover:bg-emerald-700" data-testid="speak-more-button">{t("More scenes", "আরও দৃশ্য")}</Link>
      </div>
    </div>
  );
}

function useConversation(cid) {
  const [conv, setConv] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api.get(`/conversations/${cid}`).then((r) => setConv(r.data)).catch((e) => setError(formatApiError(e))); }, [cid]);
  return { conv, error };
}

export default function ConversationPlayer() {
  const { cid } = useParams();
  const nav = useNavigate();
  const { t, tx, soundOn } = useAuth();
  const { conv, error } = useConversation(cid);
  const [run, setRun] = useState(0);
  const [pos, setPos] = useState(0);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [picks, setPicks] = useState({});
  const [showMeaning, setShowMeaning] = useState(true);
  const endRef = useRef(null);
  const lines = conv?.lines || [];
  const isSat = conv?.course_slug === "santhali";
  const turns = lines.filter((l) => l.speaker === "learner" && l.options?.length).length;
  const current = lines[pos];
  const waiting = current?.speaker === "learner" && current.options?.length;
  const finished = conv && pos >= lines.length;

  useEffect(() => {
    if (!conv || finished || waiting) return;
    const id = setTimeout(() => setPos((p) => p + 1), pos === 0 ? 400 : 1100);
    return () => clearTimeout(id);
  }, [conv, pos, waiting, finished, run]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [pos]);

  const onPick = (opt, firstTry) => {
    if (!opt) return sfx("wrong", soundOn);
    sfx("correct", soundOn);
    setScore((s) => ({ correct: s.correct + (firstTry ? 1 : 0), total: s.total + 1 }));
    setPicks((p) => ({ ...p, [pos]: { ...opt, speaker: "learner" } }));
    setPos((p) => p + 1);
  };
  const again = () => { setScore({ correct: 0, total: 0 }); setPicks({}); setPos(0); setRun((r) => r + 1); };

  if (error) return <div className="p-8 text-center text-stone-600" data-testid="speak-error">{error} <Link to="/speak" className="font-bold text-emerald-700">{t("Back", "ফিরে যাও")}</Link></div>;
  const shown = lines.slice(0, Math.min(pos + (waiting ? 0 : 1), lines.length))
    .map((l, i) => (l.speaker === "jili" ? l : picks[i])).filter(Boolean);

  return (
    <div className="min-h-screen bg-[#fdfbf6]" data-testid="speak-player">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-[#fdfbf6]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <button onClick={() => nav("/speak")} aria-label={t("Close", "বন্ধ করো")} className="rounded-full p-2 text-stone-500 hover:bg-stone-100" data-testid="speak-close-button"><X className="h-6 w-6" /></button>
          <Progress value={turns ? (score.total / turns) * 100 : 0} className="h-3 flex-1" data-testid="speak-progress-bar" />
          <button onClick={() => setShowMeaning((s) => !s)} aria-pressed={!showMeaning} data-testid="speak-meaning-toggle" className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-100">
            {showMeaning ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {showMeaning ? t("Hide meanings", "অর্থ লুকাও") : t("Show meanings", "অর্থ দেখাও")}
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-16 pt-5">
        {conv && <h1 className="font-display text-2xl font-bold text-stone-900" data-testid="speak-title">{tx(conv.title)}</h1>}
        {isSat && (
          <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="speak-sat-audio-note">
            <VolumeX className="mt-0.5 h-4 w-4 shrink-0" /> {t("Santhali audio coming soon. Jili's lines will play once fluent speakers record them. Read the Roman spelling aloud for now.", "সাঁওতালি অডিও শীঘ্রই আসছে। দক্ষ ভাষাভাষীরা রেকর্ড করলে জিলির কথা শোনা যাবে। এখন রোমান বানান জোরে পড়ো।")}
          </p>
        )}
        {!conv ? <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-emerald-600" /></div> : (<>
          <div className="space-y-3">{shown.map((l, i) => <Bubble key={`${run}-${i}`} l={l} isSat={isSat} showMeaning={showMeaning} idx={i} />)}</div>
          {waiting && <Choices key={`${run}-${pos}`} line={current} isSat={isSat} showMeaning={showMeaning} onPick={onPick} idx={pos} />}
          {finished && <Finished key={run} conv={conv} score={score} onAgain={again} />}
        </>)}
        <div ref={endRef} />
      </main>
    </div>
  );
}
