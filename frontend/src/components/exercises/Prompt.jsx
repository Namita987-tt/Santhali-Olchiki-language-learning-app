import { useState } from "react";
import { Eye, EyeOff, Languages } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AudioButton } from "@/components/AudioButton";
import { fileUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

export const scriptClass = (lang, big = false) =>
  lang === "sat" ? cn("font-olchiki", big ? "text-4xl sm:text-5xl" : "text-2xl") : lang === "bn" ? "font-bengali" : "";

function Masked({ text, lang }) {
  const parts = text.split("_");
  return (
    <span className={cn("font-bold text-stone-900", scriptClass(lang, true), lang !== "sat" && "text-4xl")}>
      {parts.map((p, i) => (
        <span key={i}>{p}{i < parts.length - 1 && <span className="mx-1 inline-block w-10 border-b-4 border-amber-400 align-baseline">&nbsp;</span>}</span>
      ))}
    </span>
  );
}

export function PromptBlock({ ex }) {
  const { t, lang } = useAuth();
  const p = ex.prompt || {};
  const [roman, setRoman] = useState(false);
  const [tr, setTr] = useState(false);
  const sub = p.sub && typeof p.sub === "object" ? p.sub[lang] || p.sub.bn || p.sub.en : p.sub;
  const isListen = ex.type === "listen_select";
  const isQuestion = !!ex.question_id;
  const canRoman = p.lang === "sat" && p.audio?.roman && !["type_roman", "sound"].includes(p.ask);

  return (
    <div className="flex flex-col items-center gap-3 text-center" data-testid="exercise-prompt">
      {p.passage && (
        <div className="w-full rounded-3xl border-2 border-stone-200 bg-white p-4 text-left shadow-[0_4px_0_0_#e7e5e4]" data-testid="exercise-passage">
          <p className="text-[15px] leading-relaxed text-stone-800">{p.passage}</p>
          {p.passage_translation && (<>
            <button onClick={() => setTr(!tr)} className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-sky-700" data-testid="passage-translate-toggle">
              <Languages className="h-4 w-4" /> {tr ? t("Hide Bengali", "বাংলা লুকাও") : t("Show in Bengali", "বাংলায় দেখো")}
            </button>
            {tr && <p className="mt-2 font-bengali text-[15px] leading-relaxed text-stone-600">{p.passage_translation}</p>}
          </>)}
        </div>
      )}
      {p.image_file_id ? <img src={fileUrl(p.image_file_id)} alt="" className="h-36 w-36 rounded-3xl object-cover shadow" />
        : p.picture && <div className="anim-pop flex h-32 w-32 items-center justify-center rounded-[2rem] bg-amber-50 text-7xl ring-4 ring-amber-100">{p.picture}</div>}
      {isListen ? (
        <div className="flex flex-col items-center gap-2">
          <AudioButton spec={p.audio} size="lg" showSlow testId="exercise-listen-button" />
          {isQuestion && <p className="mt-2 text-xl font-bold text-stone-900">{p.text}</p>}
        </div>
      ) : (<>
        {p.text && (p.ask === "missing" ? <Masked text={p.text} lang={p.lang} />
          : <div className={cn("font-bold leading-snug text-stone-900", isQuestion ? "text-xl sm:text-2xl" : p.lang === "sat" ? scriptClass("sat", true) : "text-2xl sm:text-3xl", !isQuestion && scriptClass(p.lang))}
              data-testid="exercise-prompt-text">{p.text}</div>)}
        {p.audio && <AudioButton spec={p.audio} testId="exercise-prompt-audio" showSlow={p.lang === "en"} />}
      </>)}
      {canRoman && (
        <button onClick={() => setRoman(!roman)} className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-orange-700" data-testid="exercise-roman-toggle">
          {roman ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {roman ? p.audio.roman : t("Show pronunciation", "উচ্চারণ দেখাও")}
        </button>
      )}
      {sub && <p className={cn("text-base font-semibold text-stone-600", scriptClass(p.sub_lang))} data-testid="exercise-prompt-sub">{sub}</p>}
    </div>
  );
}
