import { useMemo, useState } from "react";
import { scriptClass } from "./Prompt";
import { cn } from "@/lib/utils";

const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

export function MatchExercise({ ex, onChange, status }) {
  const rights = useMemo(() => shuffle(ex.pairs), [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [left, setLeft] = useState(null);
  const [right, setRight] = useState(null);
  const [done, setDone] = useState([]);
  const [bad, setBad] = useState(null);
  const [mistakes, setMistakes] = useState(0);
  const locked = status !== "idle";

  const attempt = (l, r) => {
    if (!l || !r) return;
    if (l === r) {
      const nd = [...done, l];
      setDone(nd);
      if (nd.length === ex.pairs.length) onChange({ done: true, mistakes }, true);
    } else {
      setMistakes((m) => m + 1);
      setBad([l, r]);
      setTimeout(() => setBad(null), 500);
    }
    setLeft(null);
    setRight(null);
  };

  const cell = (id, text, lang, side) => {
    const matched = done.includes(id);
    const selected = (side === "l" ? left : right) === id;
    const wrong = bad && bad[side === "l" ? 0 : 1] === id;
    return (
      <button key={`${side}-${id}`} type="button" disabled={matched || locked} data-testid={`match-${side}-${id}`}
        onClick={() => {
          if (side === "l") { setLeft(id); attempt(id, right); } else { setRight(id); attempt(left, id); }
        }}
        className={cn("btn-3d min-h-[3.5rem] rounded-2xl border-2 bg-white px-3 py-2 font-semibold text-stone-800 shadow-[0_4px_0_0_#e7e5e4]",
          selected && "border-sky-500 bg-sky-50", wrong && "anim-shake border-red-400 bg-red-50",
          matched && "border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60 shadow-none")}>
        <span className={cn(lang === "sat" ? scriptClass("sat") : lang === "bn" ? "font-bengali text-lg" : "text-lg")}>{text}</span>
      </button>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-3" data-testid="exercise-match">
      <div className="grid gap-3">{ex.pairs.map((p) => cell(p.id, p.left, p.left_lang, "l"))}</div>
      <div className="grid gap-3">{rights.map((p) => cell(p.id, p.right, p.right_lang, "r"))}</div>
    </div>
  );
}
