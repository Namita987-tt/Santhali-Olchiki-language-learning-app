import { Delete, Space } from "lucide-react";

const LETTERS = "ᱚᱛᱜᱝᱞᱟᱠᱡᱢᱣᱤᱥᱦᱧᱨᱩᱪᱫᱬᱭᱮᱯᱰᱱᱲᱳᱴᱵᱶᱷ".split("");
const MARKS = ["ᱹ", "ᱸ", "ᱺ", "ᱻ", "ᱼ", "ᱽ", "᱾", "᱿"];
const DIGITS = "᱐᱑᱒᱓᱔᱕᱖᱗᱘᱙".split("");

// On-screen Ol Chiki keyboard for devices without an Ol Chiki input method.
export function OlChikiKeyboard({ value, onChange, testId = "olchiki-keyboard" }) {
  const key = "flex h-10 min-w-[2.5rem] items-center justify-center rounded-xl border-2 border-stone-200 bg-white font-olchiki text-xl font-semibold text-stone-800 shadow-[0_3px_0_0_#e7e5e4] active:translate-y-0.5 active:shadow-none";
  return (
    <div className="rounded-2xl border-2 border-emerald-100 bg-emerald-50/60 p-2" data-testid={testId}>
      <div className="flex flex-wrap gap-1.5">
        {[...LETTERS, ...MARKS, ...DIGITS].map((ch) => (
          <button type="button" key={ch} className={key} onClick={() => onChange(value + ch)} data-testid={`${testId}-key-${ch.codePointAt(0).toString(16)}`}>{ch}</button>
        ))}
        <button type="button" className={`${key} px-4`} onClick={() => onChange(value + " ")} aria-label="space" data-testid={`${testId}-space`}><Space className="h-4 w-4" /></button>
        <button type="button" className={`${key} px-4`} onClick={() => onChange(Array.from(value).slice(0, -1).join(""))} aria-label="backspace" data-testid={`${testId}-backspace`}><Delete className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
