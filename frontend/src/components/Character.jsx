import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const IMG = {
  jili: { teach: "/characters/jili_teach.webp", cheer: "/characters/jili_cheer.webp", comfort: "/characters/jili_comfort.webp" },
  marang: { excited: "/characters/marang_excited.webp", think: "/characters/marang_think.webp" },
  piku: { happy: "/characters/piku_happy.webp", celebrate: "/characters/piku_celebrate.webp", hint: "/characters/piku_hint.webp", oops: "/characters/piku_oops.webp" },
};
const MOODS = {
  jili: { neutral: "teach", happy: "cheer", sad: "comfort", celebrate: "cheer", hint: "teach" },
  marang: { neutral: "think", happy: "excited", sad: "think", celebrate: "excited", hint: "think" },
  piku: { neutral: "happy", happy: "happy", sad: "oops", celebrate: "celebrate", hint: "hint" },
};
const SIZES = { xs: "h-12", sm: "h-20", md: "h-28", lg: "h-40", xl: "h-56", "2xl": "h-72" };
export const NAMES = { jili: "Jili", marang: "Marang", piku: "Piku" };

export const charImg = (name = "jili", mood = "neutral") => IMG[name]?.[MOODS[name]?.[mood]] || IMG.jili.teach;

export function Character({ name = "jili", mood = "neutral", size = "md", bubble, className, float = true, testId }) {
  return (
    <div className={cn("flex items-end gap-2", className)} data-testid={testId || `character-${name}`}>
      <motion.img
        key={`${name}-${mood}`}
        src={charImg(name, mood)}
        alt={`${NAMES[name]} (${mood})`}
        initial={{ scale: 0.85, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className={cn(SIZES[size], "w-auto shrink-0 object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.15)]", float && "char-float")}
        draggable={false}
      />
      {bubble && (
        <motion.div
          key={typeof bubble === "string" ? bubble : "bubble"}
          initial={{ opacity: 0, x: -6, scale: 0.95 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          className="speech-bubble mb-4 max-w-[17rem] text-sm font-semibold text-stone-800 sm:text-base"
          data-testid={`${testId || `character-${name}`}-bubble`}
        >
          {bubble}
        </motion.div>
      )}
    </div>
  );
}
