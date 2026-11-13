import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const LANGS = [
  { id: "en", label: "English", sub: "Use the app in English" },
  { id: "bn", label: "বাংলা", sub: "অ্যাপটি বাংলায় ব্যবহার করো" },
  { id: "sat", label: "ᱥᱟᱱᱛᱟᱲᱤ", sub: "Santhali (partly translated — English used where needed)" },
];
const GOALS = [[10, "Casual", "সহজ", "5 min"], [20, "Regular", "নিয়মিত", "10 min"], [30, "Serious", "মনোযোগী", "15 min"], [50, "Intense", "তীব্র", "20+ min"]];

function Choice({ selected, onClick, children, testId }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId}
      className={cn("btn-3d flex w-full items-center justify-between gap-3 rounded-2xl border-2 bg-white px-5 py-4 text-left shadow-[0_4px_0_0_#e7e5e4]",
        selected ? "border-emerald-500 bg-emerald-50 shadow-[0_4px_0_0_#22c55e]" : "border-stone-200 hover:border-emerald-300")}>
      <div className="min-w-0">{children}</div>
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2", selected ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300")}>
        {selected && <Check className="h-4 w-4" />}
      </span>
    </button>
  );
}

export default function Onboarding() {
  const { t, user, setUser, setGuestLang } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState(user?.settings?.interface_lang || "en");
  const [direction, setDirection] = useState(user?.settings?.direction || "sat_via_en");
  const [goal, setGoal] = useState(20);
  const [busy, setBusy] = useState(false);
  const tt = (en, bn, sat) => (lang === "bn" ? bn : lang === "sat" ? sat ?? en : en);

  const DIRS = [
    { id: "sat_via_en", title: tt("Learn Santhali through English", "ইংরেজির মাধ্যমে সাঁওতালি শেখো"), sub: "ᱚᱞ ᱪᱤᱠᱤ → English" },
    { id: "sat_via_bn", title: tt("Learn Santhali through Bengali", "বাংলার মাধ্যমে সাঁওতালি শেখো"), sub: "ᱚᱞ ᱪᱤᱠᱤ → বাংলা" },
    { id: "en_via_bn", title: tt("Learn English through Bengali", "বাংলার মাধ্যমে ইংরেজি শেখো"), sub: "English → বাংলা" },
    { id: "en_via_sat", title: tt("Learn English through Santhali", "সাঁওতালির মাধ্যমে ইংরেজি শেখো"), sub: "English → ᱥᱟᱱᱛᱟᱲᱤ" },
  ];

  const finish = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/me/onboarding", { interface_lang: lang, direction, daily_goal: goal, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata" });
      setGuestLang(lang);
      setUser(data);
      navigate("/home", { replace: true });
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    {
      char: ["jili", "neutral"], bubble: "Johar! জোহার! ᱡᱚᱦᱟᱨ! Which language should I speak with you?",
      body: LANGS.map((l) => (
        <Choice key={l.id} selected={lang === l.id} onClick={() => setLang(l.id)} testId={`onboarding-lang-${l.id}`}>
          <p className={cn("text-xl font-bold", l.id === "sat" && "font-olchiki")}>{l.label}</p><p className="text-sm text-stone-500">{l.sub}</p>
        </Choice>)),
    },
    {
      char: ["marang", "happy"], bubble: tt("What would you like to learn?", "তুমি কী শিখতে চাও?"),
      body: DIRS.map((d) => (
        <Choice key={d.id} selected={direction === d.id} onClick={() => setDirection(d.id)} testId={`onboarding-direction-${d.id}`}>
          <p className="text-lg font-bold">{d.title}</p><p className="font-olchiki text-sm text-stone-500">{d.sub}</p>
        </Choice>)),
    },
    {
      char: ["piku", "happy"], bubble: tt("How much would you like to learn each day? Small steps every day work best!", "প্রতিদিন কতটা শিখতে চাও? প্রতিদিন ছোট ছোট পদক্ষেপই সবচেয়ে ভালো!"),
      body: GOALS.map(([xp, en, bn, mins]) => (
        <Choice key={xp} selected={goal === xp} onClick={() => setGoal(xp)} testId={`onboarding-goal-${xp}`}>
          <p className="text-lg font-bold">{tt(en, bn)} · {xp} XP</p><p className="text-sm text-stone-500">≈ {mins} / {tt("day", "দিন")}</p>
        </Choice>)),
    },
    {
      char: ["jili", "happy"], bubble: tt("Meet the team! We'll learn together.", "আমাদের দলের সাথে পরিচিত হও! একসাথে শিখব।"),
      body: (
        <div className="grid gap-3" data-testid="onboarding-meet">
          {[["jili", "neutral", "Jili", tt("Teaches you new words and explains lessons.", "নতুন শব্দ শেখায় ও পাঠ বুঝিয়ে দেয়।")],
            ["marang", "happy", "Marang", tt("Brings quizzes and daily challenges.", "কুইজ ও দৈনিক চ্যালেঞ্জ নিয়ে আসে।")],
            ["piku", "hint", "Piku", tt("Gives hints and celebrates with you.", "সংকেত দেয় ও তোমার সাথে উদযাপন করে।")]].map(([n, m, name, desc]) => (
            <div key={n} className="flex items-center gap-4 rounded-2xl border-2 border-stone-200 bg-white p-3">
              <Character name={n} mood={m} size="sm" float={false} />
              <div><p className="font-display text-xl font-bold">{name}</p><p className="text-sm text-stone-600">{desc}</p></div>
            </div>
          ))}
        </div>
      ),
    },
  ];
  const s = steps[step];

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-6" data-testid="onboarding-page">
      <Progress value={((step + 1) / steps.length) * 100} className="h-3 bg-stone-200 [&>div]:bg-emerald-500" />
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="flex flex-1 flex-col gap-6 py-8">
          <Character name={s.char[0]} mood={s.char[1]} size="lg" bubble={s.bubble} testId={`onboarding-character-${step}`} />
          <div className="grid gap-3">{s.body}</div>
        </motion.div>
      </AnimatePresence>
      <div className="flex gap-3">
        {step > 0 && <button onClick={() => setStep(step - 1)} className="btn-3d rounded-2xl border-2 border-stone-300 bg-white px-6 py-3.5 font-bold" data-testid="onboarding-back-button">{tt("Back", "পিছনে")}</button>}
        <button disabled={busy} onClick={() => (step < steps.length - 1 ? setStep(step + 1) : finish())} data-testid="onboarding-next-button"
          className="btn-3d flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-lg font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700">
          {busy && <Loader2 className="h-5 w-5 animate-spin" />}{step < steps.length - 1 ? tt("Continue", "চালিয়ে যাও") : tt("Start learning", "শেখা শুরু করো")}
        </button>
      </div>
    </div>
  );
}
