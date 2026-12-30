import { Heart, PenLine } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { AudioButton } from "@/components/AudioButton";
import { StatusBadge } from "@/components/StatusBadge";
import { fileUrl } from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const spec = (w, lang, field) => (w?.[field] ? { lang, text: w[field], roman: lang === "sat" ? w.roman : null, vocab_id: w.vocab_id, variants: w.audio?.[lang] || [] } : null);
export const satAudio = (w) => spec(w, "sat", "santali");
export const enAudio = (w) => spec(w, "en", "english");
export const bnAudio = (w) => spec(w, "bn", "bengali");

export function Picture({ word, className }) {
  if (word?.image_file_id) return <img src={fileUrl(word.image_file_id)} alt={word.english} loading="lazy" className={cn("h-14 w-14 rounded-xl object-cover", className)} />;
  if (word?.picture) return <span className={cn("text-4xl leading-none", className)} aria-hidden>{word.picture}</span>;
  return null;
}

function Row({ label, children, testId }) {
  return (
    <div className="flex items-baseline gap-2" data-testid={testId}>
      <span className="w-16 shrink-0 text-[11px] font-bold uppercase tracking-wider text-stone-400">{label}</span>
      <span className="min-w-0 text-stone-800">{children}</span>
    </div>
  );
}

export function WordLines({ word, big = false }) {
  const { t } = useAuth();
  return (
    <div className="space-y-1.5">
      <Row label="Ol Chiki" testId="word-olchiki">
        {word.santali ? <span className={cn("font-olchiki font-bold text-emerald-900", big ? "text-4xl" : "text-2xl")}>{word.santali}</span>
          : <span className="text-sm italic text-stone-400">{t("Santhali translation needed", "সাঁওতালি অনুবাদ প্রয়োজন")}</span>}
      </Row>
      {word.roman && <Row label="Roman" testId="word-roman"><span className="font-semibold italic text-orange-700">{word.roman}</span></Row>}
      <Row label="English" testId="word-english"><span className="font-semibold">{word.english}</span></Row>
      <Row label="বাংলা" testId="word-bengali"><span className="font-bengali font-semibold">{word.bengali}</span></Row>
    </div>
  );
}

export function WordCard({ word, favourite, onToggleFav, onOpen, headword = "santali" }) {
  const { t } = useAuth();
  const head = word[headword] || word.english;
  return (
    <div role="button" tabIndex={0} onClick={() => onOpen?.(word)} onKeyDown={(e) => e.key === "Enter" && onOpen?.(word)}
      data-testid={`word-card-${word.vocab_id}`}
      className="group relative flex cursor-pointer flex-col gap-3 rounded-3xl border-2 border-stone-200 bg-white p-4 shadow-[0_4px_0_0_#e7e5e4] transition-transform hover:-translate-y-0.5 hover:border-emerald-300">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <Picture word={word} />
          <div className="min-w-0">
            <div className={cn("truncate font-bold text-stone-900", headword === "santali" ? "font-olchiki text-2xl" : "text-xl")}>{head}</div>
            {headword === "santali" && word.roman && <div className="text-sm italic text-orange-700">{word.roman}</div>}
          </div>
        </div>
        {onToggleFav && (
          <button onClick={(e) => { e.stopPropagation(); onToggleFav(word); }} data-testid={`word-fav-${word.vocab_id}`}
            aria-label={t("Save word", "শব্দ সংরক্ষণ")} className="rounded-full p-2 hover:bg-rose-50">
            <Heart className={cn("h-5 w-5", favourite ? "fill-rose-500 text-rose-500" : "text-stone-400")} />
          </button>
        )}
      </div>
      <div className="grid gap-1 text-sm">
        {headword !== "santali" && (word.santali ? <span className="font-olchiki text-lg font-bold text-emerald-900">{word.santali} <span className="font-sans text-sm italic text-orange-700">{word.roman}</span></span>
          : <span className="text-xs italic text-stone-400">{t("Santhali translation needed", "সাঁওতালি অনুবাদ প্রয়োজন")}</span>)}
        {headword !== "english" && <span className="font-semibold text-stone-700">EN · {word.english}</span>}
        {headword !== "bengali" && <span className="font-bengali font-semibold text-stone-700">বাং · {word.bengali}</span>}
      </div>
      <div className="mt-auto flex items-center justify-between">
        <StatusBadge status={word.status} testId={`word-status-${word.vocab_id}`} />
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {word.santali && <AudioButton spec={satAudio(word)} size="sm" testId={`word-audio-sat-${word.vocab_id}`} />}
          <AudioButton spec={enAudio(word)} size="sm" testId={`word-audio-en-${word.vocab_id}`} />
        </div>
      </div>
    </div>
  );
}

export function WordDialog({ word, onClose }) {
  const { t } = useAuth();
  const ex = word?.example || {};
  return (
    <Dialog open={!!word} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-lg" data-testid="word-dialog">
        {word && (<>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 font-display text-2xl"><Picture word={word} />{word.english}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2"><StatusBadge status={word.status} />
              <span className="text-xs capitalize text-stone-500">{word.category}</span></DialogDescription>
          </DialogHeader>
          <WordLines word={word} big />
          <div className="grid gap-2.5 rounded-2xl bg-stone-50 p-3" data-testid="dialog-audio-section">
            {[["Santhali", satAudio(word), "sat"], ["English", enAudio(word), "en"], ["বাংলা", bnAudio(word), "bn"]].map(([label, s, k]) => s && (
              <div key={k} className="flex flex-wrap items-center gap-3">
                <span className="w-16 shrink-0 text-[11px] font-bold uppercase tracking-wider text-stone-400">{label}</span>
                <AudioButton spec={s} size="sm" showSlow testId={`dialog-audio-${k}`} />
              </div>
            ))}
          </div>
          {word.status !== "verified" && word.santali && (
            <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900" data-testid="dialog-review-note">
              {t("This Santhali entry has not yet been verified by a fluent reviewer. Spelling or meaning may change.",
                "এই সাঁওতালি শব্দটি এখনো দক্ষ পর্যালোচক যাচাই করেননি। বানান বা অর্থ বদলাতে পারে।")}
            </p>
          )}
          {word.pronunciation_note && <p className="rounded-2xl bg-sky-50 p-3 text-sm text-sky-900"><b>{t("Pronunciation", "উচ্চারণ")}:</b> {word.pronunciation_note}</p>}
          {(ex.santali || ex.english) && (
            <div className="rounded-2xl border-2 border-dashed border-stone-200 p-3 text-sm" data-testid="dialog-example">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">{t("Example", "উদাহরণ")}</p>
              {ex.santali && <p className="font-olchiki text-lg font-bold text-emerald-900">{ex.santali}</p>}
              {ex.roman && <p className="italic text-orange-700">{ex.roman}</p>}
              {ex.english && <p className="font-semibold">{ex.english}</p>}
              {ex.bengali && <p className="font-bengali">{ex.bengali}</p>}
            </div>
          )}
          {word.region_note && <p className="text-sm text-stone-600"><b>{t("Regional note", "আঞ্চলিক টীকা")}:</b> {word.region_note}</p>}
          <Link to={`/contribute?vocab_id=${word.vocab_id}`} onClick={onClose} data-testid="dialog-suggest-link"
            className="flex items-center justify-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-4 py-3 font-bold text-stone-700 hover:bg-stone-50">
            <PenLine className="h-4 w-4" /> {t("Suggest a correction or recording", "সংশোধন বা রেকর্ডিং প্রস্তাব করো")}
          </Link>
        </>)}
      </DialogContent>
    </Dialog>
  );
}
