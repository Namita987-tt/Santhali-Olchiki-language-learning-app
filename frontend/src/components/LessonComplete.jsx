import { useEffect } from "react";
import confetti from "canvas-confetti";
import { Flame, Zap, Target, Heart, Crown, Award } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { DynIcon } from "@/components/DynIcon";

export function LessonComplete({ result, mode, onContinue, onAgain }) {
  const { t, tx } = useAuth();
  useEffect(() => {
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.35 }, colors: ["#15803d", "#eab308", "#c2410c", "#b91c1c", "#ffffff"] });
  }, []);
  const acc = Math.round((result.accuracy ?? 0) * 100);
  const stat = (Icon, label, value, cls, testId) => (
    <div className={`flex flex-col items-center rounded-2xl border-2 bg-white px-3 py-3 ${cls}`} data-testid={testId}>
      <span className="text-[11px] font-extrabold uppercase tracking-wider">{label}</span>
      <span className="mt-1 flex items-center gap-1 font-display text-2xl font-extrabold text-stone-900"><Icon className="h-5 w-5" />{value}</span>
    </div>
  );
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-xl flex-col items-center justify-center gap-6 px-5 py-10 text-center" data-testid="lesson-complete">
      <div className="flex items-end justify-center">
        <Character name="jili" mood="celebrate" size="xl" />
        <Character name="piku" mood="celebrate" size="lg" className="-ml-6" />
      </div>
      <motion.h1 initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-4xl font-extrabold text-emerald-800 sm:text-5xl">
        {mode === "daily" ? t("Daily challenge done!", "দৈনিক চ্যালেঞ্জ শেষ!") : mode === "review" ? t("Revision complete!", "পুনরাবৃত্তি শেষ!") : t("Lesson complete!", "পাঠ সম্পূর্ণ!")}
      </motion.h1>
      <div className="grid w-full grid-cols-3 gap-3">
        {stat(Zap, "XP", `+${result.xp_gained ?? 0}`, "border-amber-300 text-amber-600", "complete-xp")}
        {stat(Target, t("Accuracy", "নির্ভুলতা"), `${acc}%`, "border-emerald-300 text-emerald-600", "complete-accuracy")}
        {stat(Flame, t("Streak", "টানা"), result.streak?.current ?? 0, "border-orange-300 text-orange-600", "complete-streak")}
      </div>
      <div className="flex w-full flex-col gap-2">
        {result.level_up && <p className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-bold text-white" data-testid="complete-level-up"><Crown className="h-5 w-5" />{t("Level up! You reached level", "নতুন স্তর! তুমি পৌঁছেছ স্তর")} {result.level?.level}</p>}
        {result.goal_met_now && <p className="rounded-2xl bg-amber-100 px-4 py-3 font-bold text-amber-900" data-testid="complete-goal-met">{t("Daily goal reached — wonderful consistency!", "আজকের লক্ষ্য পূরণ — দারুণ ধারাবাহিকতা!")}</p>}
        {result.heart_restored && <p className="flex items-center justify-center gap-2 rounded-2xl bg-rose-100 px-4 py-3 font-bold text-rose-800" data-testid="complete-heart"><Heart className="h-5 w-5 fill-rose-500" />{t("You earned back a heart!", "তুমি একটি হার্ট ফিরে পেয়েছ!")}</p>}
        {result.already_claimed && <p className="rounded-2xl bg-stone-100 px-4 py-3 text-sm font-semibold text-stone-700">{t("You already claimed today's challenge XP. Great practice anyway!", "আজকের চ্যালেঞ্জের XP আগেই নেওয়া হয়েছে। তবু দারুণ অনুশীলন!")}</p>}
        {(result.new_badges || []).map((b) => (
          <div key={b.badge_id} className="anim-pop flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-white px-4 py-3 text-left" data-testid={`complete-badge-${b.badge_id}`}>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 text-stone-900"><DynIcon name={b.icon} className="h-6 w-6" /></span>
            <div><p className="flex items-center gap-1 text-xs font-extrabold uppercase text-amber-700"><Award className="h-3 w-3" />{t("New badge", "নতুন ব্যাজ")}</p>
              <p className="font-display text-lg font-bold">{tx(b.title)}</p></div>
          </div>
        ))}
      </div>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <button onClick={onAgain} data-testid="complete-again-button" className="btn-3d flex-1 rounded-2xl border-2 border-stone-300 bg-white px-6 py-3.5 font-bold text-stone-700 shadow-[0_4px_0_0_#d6d3d1]">
          {t("Practise again", "আবার অনুশীলন")}
        </button>
        <button onClick={onContinue} data-testid="complete-continue-button" className="btn-3d flex-1 rounded-2xl bg-emerald-600 px-6 py-3.5 text-lg font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700">
          {t("Continue", "চালিয়ে যাও")}
        </button>
      </div>
    </div>
  );
}
