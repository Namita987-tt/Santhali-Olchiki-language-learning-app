import { useAuth } from "@/context/AuthContext";
import { Input } from "@/components/ui/input";
import { PromptBlock } from "./Prompt";
import { cn } from "@/lib/utils";

export function SpellingExercise({ ex, value, onChange, status, onSubmit }) {
  const { t } = useAuth();
  const roman = ex.prompt?.ask === "type_roman";
  return (
    <div className="flex flex-col gap-6">
      <PromptBlock ex={ex} />
      <Input value={value || ""} onChange={(e) => onChange(e.target.value)} disabled={status !== "idle"} autoFocus
        onKeyDown={(e) => e.key === "Enter" && onSubmit?.()} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        placeholder={roman ? t("Type in Roman letters, e.g. johar", "রোমান অক্ষরে লেখো, যেমন johar") : t("Type the English word", "ইংরেজি শব্দটি লেখো")}
        data-testid="exercise-spelling-input"
        className={cn("h-16 rounded-2xl border-2 bg-white text-center text-2xl font-bold",
          status === "correct" && "border-emerald-500 bg-emerald-50", status === "wrong" && "border-red-400 bg-red-50")} />
      {roman && <p className="text-center text-xs text-stone-500">{t("Accents and apostrophes are optional.", "উচ্চারণ চিহ্ন ও অ্যাপোস্ট্রফি না দিলেও চলবে।")}</p>}
    </div>
  );
}
