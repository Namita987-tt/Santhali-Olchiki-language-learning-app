import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { AudioButton } from "@/components/AudioButton";
import { WordDialog, satAudio } from "@/components/WordCard";
import { Skeleton } from "@/components/ui/skeleton";

function LetterTile({ item, onOpen }) {
  return (
    <div role="button" tabIndex={0} onClick={() => onOpen(item)} onKeyDown={(e) => e.key === "Enter" && onOpen(item)} data-testid={`letter-${item.vocab_id}`}
      className="flex cursor-pointer flex-col items-center gap-1 rounded-3xl border-2 border-stone-200 bg-white p-3 shadow-[0_4px_0_0_#e7e5e4] transition-transform hover:-translate-y-0.5 hover:border-emerald-300">
      <span className="font-olchiki text-4xl font-bold text-emerald-900">{item.santali}</span>
      <span className="text-sm font-semibold italic text-orange-700">{item.roman}</span>
      <span className="font-bengali text-xs text-stone-500">{item.bengali}</span>
      <AudioButton spec={satAudio(item)} size="sm" testId={`letter-audio-${item.vocab_id}`} />
    </div>
  );
}

export default function Alphabet() {
  const { t } = useAuth();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => { api.get("/alphabet").then((r) => setData(r.data)).catch(() => setData({ letters: [], digits: [] })); }, []);

  return (
    <div className="space-y-6" data-testid="alphabet-page">
      <section className="grain relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-orange-600 to-orange-800 p-6 text-white">
        <div className="saree-border absolute inset-x-0 bottom-0" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-lg">
            <p className="font-olchiki text-2xl text-amber-200">ᱚᱞ ᱪᱤᱠᱤ</p>
            <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{t("Ol Chiki alphabet", "অল চিকি বর্ণমালা")}</h1>
            <p className="mt-2 text-orange-50">{t("Created by Pandit Raghunath Murmu in 1925. Tap a letter to hear it and see how it sounds.", "১৯২৫ সালে পণ্ডিত রঘুনাথ মুর্মু এই লিপি তৈরি করেন। শুনতে ও উচ্চারণ দেখতে অক্ষরে চাপ দাও।")}</p>
          </div>
          <Character name="jili" size="lg" className="hidden sm:flex" />
        </div>
      </section>
      {!data ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-36 rounded-3xl" />)}</div>
      ) : (<>
        <h2 className="font-display text-lg font-extrabold text-stone-800">{t("Letters", "অক্ষর")} · {data.letters.length}</h2>
        <div className="stagger grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6" data-testid="alphabet-letters">
          {data.letters.map((l) => <LetterTile key={l.vocab_id} item={l} onOpen={setOpen} />)}
        </div>
        {data.digits.length > 0 && (<>
          <h2 className="font-display text-lg font-extrabold text-stone-800">{t("Numbers", "সংখ্যা")}</h2>
          <div className="grid grid-cols-5 gap-3 sm:grid-cols-10" data-testid="alphabet-digits">
            {data.digits.map((d) => (
              <button key={d.vocab_id} onClick={() => setOpen(d)} data-testid={`digit-${d.vocab_id}`}
                className="flex flex-col items-center rounded-2xl border-2 border-stone-200 bg-white py-3 hover:border-emerald-300">
                <span className="font-olchiki text-3xl font-bold text-emerald-900">{d.santali}</span>
                <span className="text-xs font-semibold text-stone-500">{d.english}</span>
              </button>
            ))}
          </div>
        </>)}
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900" data-testid="alphabet-review-note">
          {t("Letter sounds are played only from verified recordings by fluent Santhali speakers. Until a letter is recorded, it shows “Santhali audio coming soon”.",
            "অক্ষরের ধ্বনি শুধু দক্ষ সাঁওতালি ভাষাভাষীদের যাচাই করা রেকর্ডিং থেকে বাজানো হয়। রেকর্ড না হওয়া পর্যন্ত “সাঁওতালি অডিও শীঘ্রই আসছে” দেখাবে।")}
        </p>
      </>)}
      <WordDialog word={open} onClose={() => setOpen(null)} />
    </div>
  );
}
