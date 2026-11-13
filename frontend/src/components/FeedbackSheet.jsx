import { useMemo } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { PRAISE, COMFORT, correctText } from "@/components/exercises/common";
import { cn } from "@/lib/utils";

export function FeedbackSheet({ ex, status, onContinue, isRetry }) {
  const { t, tx } = useAuth();
  const ok = status === "correct";
  const phrase = useMemo(() => {
    const list = ok ? PRAISE : COMFORT;
    const p = list[Math.floor(Math.random() * list.length)];
    return t(p[0], p[1]);
  }, [ok, ex.id, t]);
  const answer = correctText(ex);

  return (
    <motion.div initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 28 }}
      data-testid={ok ? "feedback-correct" : "feedback-incorrect"}
      className={cn("fixed inset-x-0 bottom-0 z-40 border-t-4 pb-[env(safe-area-inset-bottom)]", ok ? "border-emerald-500 bg-emerald-100" : "border-red-500 bg-red-100")}>
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Character name={ok ? "piku" : "jili"} mood={ok ? "happy" : "sad"} size="sm" float={false} className="hidden sm:flex" />
          <div className="min-w-0">
            <p className={cn("flex items-center gap-2 font-display text-2xl font-extrabold", ok ? "text-emerald-800" : "text-red-800")}>
              {ok ? <CheckCircle2 className="h-7 w-7" /> : <XCircle className="h-7 w-7" />} {phrase}
              {ok && !isRetry && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-sm text-stone-900" data-testid="feedback-xp">+XP</span>}
            </p>
            {!ok && answer && (
              <p className="mt-1 text-[15px] font-semibold text-red-900" data-testid="feedback-correct-answer">
                {t("Correct answer:", "সঠিক উত্তর:")} <span className="font-olchiki text-lg">{answer}</span>
              </p>
            )}
            {ex.explanation && <p className={cn("mt-1 text-sm", ok ? "text-emerald-900" : "text-red-900")} data-testid="feedback-explanation">{tx(ex.explanation)}</p>}
            {!ok && <p className="mt-1 text-xs font-semibold text-red-700">{t("You'll get another try at the end of this lesson.", "এই পাঠের শেষে আবার চেষ্টা করার সুযোগ পাবে।")}</p>}
          </div>
        </div>
        <button onClick={onContinue} autoFocus data-testid="exercise-continue-button"
          className={cn("btn-3d shrink-0 rounded-2xl px-8 py-3.5 text-lg font-extrabold text-white",
            ok ? "bg-emerald-600 shadow-[0_4px_0_0_#166534] hover:bg-emerald-700" : "bg-red-600 shadow-[0_4px_0_0_#991b1b] hover:bg-red-700")}>
          {t("Continue", "চালিয়ে যাও")}
        </button>
      </div>
    </motion.div>
  );
}
