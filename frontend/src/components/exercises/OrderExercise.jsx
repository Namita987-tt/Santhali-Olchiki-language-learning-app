import { PromptBlock, scriptClass } from "./Prompt";
import { cn } from "@/lib/utils";

export function OrderExercise({ ex, value, onChange, status }) {
  const picked = value || [];
  const pickedIds = picked.map((p) => p.id);
  const locked = status !== "idle";
  const tokenCls = cn("btn-3d rounded-xl border-2 border-stone-200 bg-white px-3 py-2 font-semibold text-stone-800 shadow-[0_3px_0_0_#e7e5e4]",
    ex.token_lang === "sat" ? "font-olchiki text-xl" : ex.token_lang === "bn" ? "font-bengali text-lg" : "text-lg");

  const emit = (arr) => onChange(arr, arr.map((x) => x.text));

  return (
    <div className="flex flex-col gap-6">
      <PromptBlock ex={ex} />
      <div className={cn("flex min-h-[4.5rem] flex-wrap content-start gap-2 rounded-2xl border-b-4 border-dashed border-stone-300 bg-white/60 p-3",
        status === "correct" && "border-emerald-400", status === "wrong" && "border-red-400")} data-testid="order-answer-area">
        {picked.map((tk) => (
          <button key={tk.id} type="button" disabled={locked} onClick={() => emit(picked.filter((x) => x.id !== tk.id))}
            className={cn(tokenCls, "anim-pop border-sky-300 bg-sky-50")} data-testid={`order-picked-${tk.id}`}>{tk.text}</button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2" data-testid="order-bank">
        {ex.tokens.map((tk) => {
          const used = pickedIds.includes(tk.id);
          return (
            <button key={tk.id} type="button" disabled={used || locked} onClick={() => emit([...picked, tk])}
              className={cn(tokenCls, used && "border-stone-200 bg-stone-100 text-transparent shadow-none")} data-testid={`order-token-${tk.id}`}>
              {tk.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const orderTexts = (value) => (value || []).map((x) => x.text);
export { scriptClass };
