import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { X, Heart, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { sfx } from "@/lib/audio";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { Splash } from "@/components/Guards";
import { Progress } from "@/components/ui/progress";
import { ChoiceExercise } from "@/components/exercises/ChoiceExercise";
import { MatchExercise } from "@/components/exercises/MatchExercise";
import { OrderExercise } from "@/components/exercises/OrderExercise";
import { SpellingExercise } from "@/components/exercises/SpellingExercise";
import { TeachCard, ExplainCard } from "@/components/exercises/TeachCard";
import { CHOICE_TYPES, ORDER_TYPES, checkAnswer, canCheck, instructionFor, isScorable } from "@/components/exercises/common";
import { FeedbackSheet } from "@/components/FeedbackSheet";
import { LessonComplete } from "@/components/LessonComplete";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

function Exercise({ ex, value, setValue, status, eliminated, onAutoCheck, onSubmit, course }) {
  if (ex.type === "teach") return <TeachCard ex={ex} course={course} />;
  if (ex.type === "explain") return <ExplainCard ex={ex} />;
  if (ex.type === "word_match") return <MatchExercise ex={ex} status={status} onChange={(v) => { setValue(v); onAutoCheck(v); }} />;
  if (ORDER_TYPES.includes(ex.type)) return <OrderExercise ex={ex} value={value} onChange={setValue} status={status} />;
  if (ex.type === "spelling") return <SpellingExercise ex={ex} value={value} onChange={setValue} status={status} onSubmit={onSubmit} />;
  if (CHOICE_TYPES.includes(ex.type)) return <ChoiceExercise ex={ex} value={value} onChange={setValue} status={status} eliminated={eliminated} />;
  return <p>Unsupported exercise</p>;
}

export default function LessonPlayer() {
  const { lessonId, mode: pmode } = useParams();
  const mode = lessonId ? "lesson" : pmode;
  const { t, soundOn, patchUser, refresh } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [value, setValue] = useState(null);
  const [status, setStatus] = useState("idle");
  const [results, setResults] = useState({});
  const [hearts, setHearts] = useState(null);
  const [eliminated, setEliminated] = useState([]);
  const [hint, setHint] = useState(null);
  const [finished, setFinished] = useState(null);
  const [noHearts, setNoHearts] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const retried = useRef(new Set());

  const load = useCallback(async () => {
    setData(null); setError(null); setFinished(null); setIdx(0); setResults({}); setStatus("idle"); setValue(null);
    retried.current = new Set();
    try {
      const { data: d } = await api.get(mode === "lesson" ? `/lessons/${lessonId}/session` : `/practice/${mode}`);
      setData(d); setQueue(d.exercises || []); setHearts(d.hearts?.count ?? null);
    } catch (e) {
      if (e.response?.data?.detail === "no_hearts") setNoHearts(true);
      else setError(formatApiError(e));
    }
  }, [lessonId, mode]);

  useEffect(() => { load(); }, [load]);

  const ex = queue[idx];
  const total = useMemo(() => (data?.exercises || []).filter(isScorable).length, [data]);
  const course = data?.lesson?.course_slug || (data?.target === "en" ? "english" : "santhali");

  const check = async (val = value) => {
    if (!ex || status !== "idle") return;
    const ok = checkAnswer(ex, val);
    setStatus(ok ? "correct" : "wrong");
    sfx(ok ? "correct" : "wrong", soundOn);
    const base = ex.id.replace(/_r$/, "");
    setResults((r) => (base in r ? r : { ...r, [base]: ok }));
    if (!ok) {
      if (!retried.current.has(base)) { retried.current.add(base); setQueue((q) => [...q, { ...ex, id: `${base}_r` }]); }
      if (mode === "lesson") {
        try { const { data: h } = await api.post("/me/hearts/lose"); setHearts(h.count); patchUser({ hearts: h }); } catch { /* offline */ }
      }
    }
  };

  const finish = async () => {
    const byId = Object.fromEntries((data.exercises || []).map((e) => [e.id, e]));
    const res = [];
    Object.entries(results).forEach(([id, ok]) => (byId[id]?.vocab_ids || []).forEach((v) => res.push({ vocab_id: v, correct: ok })));
    const correct = Object.values(results).filter(Boolean).length;
    const body = { results: res, correct, total: Math.max(total, 1) };
    try {
      const { data: out } = await api.post(mode === "lesson" ? `/lessons/${lessonId}/complete` : "/practice/complete", mode === "lesson" ? body : { ...body, mode });
      sfx("complete", soundOn);
      setFinished(out);
      refresh();
    } catch (e) {
      toast.error(formatApiError(e, t("Could not save your progress. Please check your connection.", "অগ্রগতি সংরক্ষণ হয়নি। সংযোগ দেখে নাও।")));
    }
  };

  const next = () => {
    if (mode === "lesson" && hearts === 0 && status === "wrong") { setNoHearts(true); return; }
    setStatus("idle"); setValue(null); setEliminated([]); setHint(null);
    if (idx + 1 >= queue.length) finish(); else setIdx(idx + 1);
  };

  const applyHint = () => {
    if (CHOICE_TYPES.includes(ex.type)) {
      const wrong = ex.options.filter((o) => o.id !== ex.answer && !eliminated.includes(o.id));
      if (wrong.length > 1) setEliminated([...eliminated, wrong[0].id]);
      setHint(t("I took away one wrong answer for you!", "আমি একটি ভুল উত্তর সরিয়ে দিলাম!"));
    } else if (ORDER_TYPES.includes(ex.type)) setHint(t(`It starts with “${ex.answer[0]}”.`, `শুরু হয় “${ex.answer[0]}” দিয়ে।`));
    else if (ex.type === "spelling") setHint(t(`It starts with “${ex.answer.slice(0, 2)}”…`, `শুরু হয় “${ex.answer.slice(0, 2)}” দিয়ে…`));
    else setHint(t("Start with the words you are surest about!", "যে শব্দগুলো নিশ্চিত জানো, সেগুলো দিয়ে শুরু করো!"));
  };

  if (noHearts) {
    return (
      <AlertDialog open>
        <AlertDialogContent className="rounded-3xl" data-testid="no-hearts-dialog">
          <AlertDialogHeader className="items-center text-center">
            <img src="/characters/piku_oops.webp" alt="Piku" className="h-28" />
            <AlertDialogTitle className="font-display text-2xl">{t("You're out of hearts", "তোমার হার্ট শেষ")}</AlertDialogTitle>
            <AlertDialogDescription>{t("Hearts refill by one every 30 minutes. A revision session earns one back right away!", "প্রতি ৩০ মিনিটে একটি করে হার্ট ফিরে আসে। পুনরাবৃত্তি অনুশীলন করলে এখনই একটি পাবে!")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel onClick={() => navigate("/home")} data-testid="no-hearts-home-button">{t("Back home", "হোমে ফেরো")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setNoHearts(false); navigate("/practice/review"); }} data-testid="no-hearts-practice-button" className="bg-emerald-600 hover:bg-emerald-700">
              {t("Practise to earn a heart", "অনুশীলন করে হার্ট পাও")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }
  if (error) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center" data-testid="lesson-error">
        <img src="/characters/marang_think.webp" alt="Marang" className="h-40" />
        <p className="font-display text-xl font-bold">{error}</p>
        <button onClick={() => navigate(-1)} className="btn-3d rounded-2xl bg-emerald-600 px-6 py-3 font-bold text-white shadow-[0_4px_0_0_#166534]" data-testid="lesson-error-back">{t("Go back", "ফিরে যাও")}</button>
      </div>
    );
  }
  if (!data) return <Splash />;
  if (finished) {
    return <LessonComplete result={finished} mode={mode} onAgain={load} onContinue={() => navigate(mode === "lesson" ? `/learn?course=${course}` : "/home")} />;
  }
  if (!queue.length) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center" data-testid="practice-empty">
        <Character name="marang" mood="neutral" size="xl" />
        <p className="font-display text-2xl font-bold">{t("Nothing to revise yet!", "এখনো পুনরাবৃত্তির কিছু নেই!")}</p>
        <p className="text-stone-600">{t("Finish a lesson first — the words you learn will come back here at the right time.", "আগে একটি পাঠ শেষ করো — শেখা শব্দগুলো ঠিক সময়ে এখানে ফিরে আসবে।")}</p>
        <button onClick={() => navigate("/learn")} className="btn-3d rounded-2xl bg-emerald-600 px-6 py-3 font-bold text-white shadow-[0_4px_0_0_#166534]" data-testid="practice-empty-learn">{t("Start learning", "শেখা শুরু করো")}</button>
      </div>
    );
  }

  const scorable = isScorable(ex);
  const pct = (idx / queue.length) * 100;
  const bubble = hint || instructionFor(ex, t);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--canvas)]" data-testid="lesson-player">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 pt-4">
        <button onClick={() => setExitOpen(true)} aria-label="Exit" className="rounded-full p-2 text-stone-500 hover:bg-stone-200" data-testid="lesson-exit-button"><X className="h-6 w-6" /></button>
        <Progress value={pct} className="h-4 flex-1 bg-stone-200 [&>div]:bg-emerald-500" data-testid="lesson-progress" />
        {mode === "lesson" && hearts !== null && (
          <span className="flex items-center gap-1 font-extrabold text-rose-600" data-testid="lesson-hearts"><Heart className="h-5 w-5 fill-rose-500" />{hearts}</span>
        )}
      </header>
      <p className="mx-auto mt-2 w-full max-w-3xl px-6 text-xs font-bold uppercase tracking-wider text-stone-400" data-testid="lesson-type-label">
        {mode === "daily" ? t("Daily challenge", "দৈনিক চ্যালেঞ্জ") : mode === "review" ? t("Mixed revision", "মিশ্র পুনরাবৃত্তি") : ""}
        {ex.id.endsWith("_r") && ` · ${t("Try again", "আবার চেষ্টা")}`}
      </p>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 pb-40 pt-4">
        <div className="flex items-end justify-between gap-3">
          <Character name={hint ? "piku" : ex.character || "jili"} mood={hint ? "hint" : status === "correct" ? "happy" : status === "wrong" ? "sad" : "neutral"}
            size="md" bubble={bubble} testId="lesson-character" />
          {scorable && status === "idle" && (
            <button onClick={applyHint} className="mb-3 flex shrink-0 items-center gap-1 rounded-full border-2 border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800 hover:bg-amber-100" data-testid="lesson-hint-button">
              <Lightbulb className="h-4 w-4" /> {t("Hint", "সংকেত")}
            </button>
          )}
        </div>
        <div key={ex.id} className="rise-in">
          <Exercise ex={ex} value={value} setValue={setValue} status={status} eliminated={eliminated} course={course}
            onAutoCheck={(v) => check(v)} onSubmit={() => canCheck(ex, value) && check()} />
        </div>
      </main>

      {status === "idle" ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto flex max-w-3xl justify-end px-5 py-4">
            {scorable ? (
              ex.type !== "word_match" && (
                <button onClick={() => check()} disabled={!canCheck(ex, value)} data-testid="exercise-check-button"
                  className="btn-3d w-full rounded-2xl bg-emerald-600 px-10 py-3.5 text-lg font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700 disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none sm:w-auto">
                  {t("Check", "যাচাই করো")}
                </button>
              )
            ) : (
              <button onClick={next} data-testid="lesson-continue-button"
                className="btn-3d w-full rounded-2xl bg-emerald-600 px-10 py-3.5 text-lg font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700 sm:w-auto">
                {t("Continue", "চালিয়ে যাও")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <FeedbackSheet ex={ex} status={status} onContinue={next} isRetry={ex.id.endsWith("_r")} />
      )}

      <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Leave this lesson?", "পাঠ ছেড়ে যাবে?")}</AlertDialogTitle>
            <AlertDialogDescription>{t("Your progress in this lesson will not be saved.", "এই পাঠের অগ্রগতি সংরক্ষিত হবে না।")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="lesson-exit-cancel">{t("Keep learning", "শিখতে থাকো")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => navigate(-1)} className="bg-red-600 hover:bg-red-700" data-testid="lesson-exit-confirm">{t("Leave", "ছেড়ে যাও")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
