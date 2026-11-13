import { PromptBlock, scriptClass } from "./Prompt";
import { cn } from "@/lib/utils";

export function ChoiceExercise({ ex, value, onChange, status, eliminated = [] }) {
  const locked = status !== "idle";
  const long = ex.options.some((o) => (o.text || "").length > 16);
  return (
    <div className="flex flex-col gap-6">
      <PromptBlock ex={ex} />
      <div className={cn("grid gap-3", long ? "grid-cols-1" : "grid-cols-2")} data-testid="exercise-options">
        {ex.options.map((o, i) => {
          const sel = value === o.id;
          const isAns = o.id === ex.answer;
          const gone = eliminated.includes(o.id);
          return (
            <button key={o.id} type="button" disabled={locked || gone} onClick={() => onChange(o.id)} data-testid={`exercise-option-${i}`}
              className={cn("btn-3d flex min-h-[3.75rem] items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-left font-semibold text-stone-800 shadow-[0_4px_0_0_#e7e5e4]",
                !locked && !gone && "hover:border-emerald-400 hover:bg-emerald-50/50",
                sel && !locked && "border-sky-500 bg-sky-50 shadow-[0_4px_0_0_#0ea5e9]",
                locked && isAns && "border-emerald-500 bg-emerald-50 shadow-[0_4px_0_0_#22c55e]",
                locked && sel && !isAns && "anim-shake border-red-400 bg-red-50 shadow-[0_4px_0_0_#ef4444]",
                gone && "opacity-30 line-through")}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-stone-200 text-xs font-bold text-stone-400">{i + 1}</span>
              <span className={cn("min-w-0 break-words", o.lang === "sat" ? scriptClass("sat") : o.lang === "bn" ? "font-bengali text-lg" : "text-lg")}>{o.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
