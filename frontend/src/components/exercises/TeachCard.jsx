import { useState } from "react";
import { Link } from "react-router-dom";
import { PenTool, Languages } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AudioButton } from "@/components/AudioButton";
import { StatusBadge } from "@/components/StatusBadge";
import { Picture, satAudio, enAudio } from "@/components/WordCard";

export function TeachCard({ ex, course }) {
  const { t } = useAuth();
  const w = ex.entry;
  const isSat = course === "santhali";
  if (ex.alphabet) {
    return (
      <div className="anim-pop mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-[2rem] border-2 border-emerald-200 bg-white p-6 text-center shadow-[0_6px_0_0_#bbf7d0]" data-testid="teach-card">
        <span className={isSat ? "font-olchiki text-8xl font-bold text-emerald-900" : "text-8xl font-black text-emerald-900"}>
          {isSat ? w.santali : `${w.english}${w.english.toLowerCase()}`}
        </span>
        <p className="text-lg font-bold text-orange-700">{t("Sound", "ধ্বনি")}: “{w.roman}”</p>
        <p className="font-bengali text-lg font-semibold text-stone-700">বাংলা: {w.bengali}</p>
        {w.pronunciation_note && <p className="text-sm text-stone-600">{w.pronunciation_note}</p>}
        <AudioButton spec={isSat ? { lang: "sat", text: w.santali, roman: w.roman, file_id: w.audio_file_id } : { lang: "en", text: w.english }} size="lg" testId="teach-audio" />
        {isSat && <Link to="/alphabet" className="inline-flex items-center gap-1 text-sm font-bold text-sky-700" target="_blank"><PenTool className="h-4 w-4" />{t("Practise writing it", "লেখা অনুশীলন করো")}</Link>}
        <StatusBadge status={w.status} />
      </div>
    );
  }
  return (
    <div className="anim-pop mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-[2rem] border-2 border-emerald-200 bg-white p-6 text-center shadow-[0_6px_0_0_#bbf7d0]" data-testid="teach-card">
      <Picture word={w} className="text-7xl" />
      {w.santali && <span className="font-olchiki text-5xl font-bold text-emerald-900" data-testid="teach-olchiki">{w.santali}</span>}
      {w.roman && <span className="text-lg font-bold italic text-orange-700">{w.roman}</span>}
      <span className={w.santali ? "text-xl font-bold" : "text-4xl font-black text-emerald-900"}>{w.english}</span>
      <span className="font-bengali text-xl font-semibold text-stone-700">{w.bengali}</span>
      <div className="flex gap-3">
        {w.santali && <AudioButton spec={satAudio(w)} size="md" showSlow testId="teach-audio-sat" />}
        {(!isSat || !w.santali) && <AudioButton spec={enAudio(w)} size="md" showSlow testId="teach-audio-en" />}
      </div>
      {(w.example?.english || w.example?.santali) && (
        <p className="rounded-2xl bg-stone-50 px-4 py-2 text-sm text-stone-600">
          {w.example.santali && <span className="block font-olchiki text-base text-emerald-900">{w.example.santali}</span>}
          {w.example.english} {w.example.bengali && <span className="block font-bengali">{w.example.bengali}</span>}
        </p>
      )}
      {w.pronunciation_note && <p className="text-sm text-sky-800">{w.pronunciation_note}</p>}
      <StatusBadge status={w.status} />
    </div>
  );
}

export function ExplainCard({ ex }) {
  const { t, tx, lang } = useAuth();
  const [other, setOther] = useState(false);
  const notes = ex.notes || {};
  const alt = lang === "bn" ? notes.en : notes.bn;
  return (
    <div className="anim-pop mx-auto w-full max-w-lg rounded-[2rem] border-2 border-amber-200 bg-amber-50/70 p-6 shadow-[0_6px_0_0_#fde68a]" data-testid="explain-card">
      <p className="mb-2 font-display text-2xl font-bold text-stone-900">{tx(ex.title)}</p>
      <p className={lang === "bn" ? "font-bengali text-lg leading-relaxed text-stone-800" : "text-lg leading-relaxed text-stone-800"}>{tx(notes)}</p>
      {alt && (<>
        <button onClick={() => setOther(!other)} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-sky-700" data-testid="explain-toggle-lang">
          <Languages className="h-4 w-4" /> {lang === "bn" ? (other ? "Hide English" : "Show in English") : (other ? t("Hide Bengali") : t("Explain in Bengali", "বাংলায় বুঝিয়ে দাও"))}
        </button>
        {other && <p className={lang === "bn" ? "mt-2 text-base text-stone-600" : "mt-2 font-bengali text-base text-stone-600"}>{alt}</p>}
      </>)}
    </div>
  );
}
