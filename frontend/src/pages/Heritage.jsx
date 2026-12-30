import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ArrowDown, ArrowRight, VolumeX, HandHeart, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { DynIcon } from "@/components/DynIcon";
import { WordCard, WordDialog } from "@/components/WordCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const FILTERS = [["All", "All", "সব"], ["Festival", "Festivals", "উৎসব"], ["History", "History", "ইতিহাস"], ["Community", "Community", "সমাজ"], ["Language", "Language", "ভাষা"]];
const SCENE_BG = {
  festival: "bg-[linear-gradient(180deg,#d8e9d1,#edc986)]", hool: "bg-[linear-gradient(180deg,#d8e2cf,#c99d70)]",
  community: "bg-[linear-gradient(180deg,#d5e6da,#eacb8b)]", language: "bg-[linear-gradient(180deg,#dce9c7,#f3dfaa)]",
};
const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

function Figure({ color, label }) {
  return (
    <div className={cn("heritage-figure", color)} role="img" aria-label={label}>
      <span className="hf-head" /><span className="hf-body" /><span className="hf-legs" />
    </div>
  );
}

export function Scene({ a, tall }) {
  const { t } = useAuth();
  const label = FILTERS.find((f) => f[0] === a.category) || FILTERS[0];
  return (
    <div className={cn("heritage-scene relative flex items-end justify-center gap-5 overflow-hidden pb-4", tall ? "h-52" : "h-48", SCENE_BG[a.scene] || SCENE_BG.language)}>
      <span className="absolute left-3.5 top-3.5 z-10 rounded-full bg-[#fffdf8]/85 px-2.5 py-1 text-[11px] font-black text-[#173f32]">{t(label[1], label[2])}</span>
      {a.characters?.length ? a.characters.slice(0, 3).map((n, i) => <Figure key={n} color={a.colors?.[i] || "green"} label={n} />) : (
        <div className="relative z-10 mb-6 flex flex-col items-center gap-2 text-[#173f32]">
          {a.glyph ? <span className="font-olchiki text-5xl font-bold">{a.glyph}</span> : <DynIcon name={a.icon} className="h-14 w-14" />}
        </div>
      )}
    </div>
  );
}

function BnSoon({ a, className }) {
  const { lang } = useAuth();
  if (lang !== "bn" || (a.title?.bn && a.body?.bn)) return null;
  return <span className={cn("inline-block rounded-full bg-[#fff8e8] px-2.5 py-0.5 text-[11px] font-bold text-[#8a6d2f] font-bengali", className)} data-testid={`heritage-bn-soon-${a.article_id}`}>বাংলা সংস্করণ শীঘ্রই আসছে</span>;
}

export function StoryCard({ a, onOpen }) {
  const { tx, t } = useAuth();
  return (
    <article className="group overflow-hidden rounded-[20px] border border-[#e9e3d6] bg-[#fffdf8] shadow-[0_8px_24px_rgba(34,47,37,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(34,47,37,0.1)]" data-testid={`heritage-story-${a.article_id}`}>
      <Scene a={a} />
      <div className="p-5">
        <BnSoon a={a} className="mb-2" />
        <h3 className="mb-2 font-display text-lg font-bold tracking-tight text-[#173f32]">{tx(a.title)}</h3>
        <p className="mb-4 min-h-[48px] text-sm leading-relaxed text-[#6d786f]">{tx(a.summary) || tx(a.body).slice(0, 110) + "…"}</p>
        <button type="button" onClick={() => onOpen(a)} data-testid={`heritage-read-${a.article_id}`} className="inline-flex items-center gap-1 font-black text-[#245c46] hover:underline">
          {t("Read story", "গল্প পড়ো")} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </article>
  );
}

function StoryDialog({ a, onClose }) {
  const { tx, t } = useAuth();
  const label = a && (FILTERS.find((f) => f[0] === a.category) || FILTERS[0]);
  return (
    <Dialog open={!!a} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[88vh] w-[calc(100%-28px)] max-w-2xl overflow-y-auto rounded-[22px] border-0 bg-[#fffdf8] p-0" data-testid="heritage-story-dialog">
        {a && (<>
          <Scene a={a} tall />
          <div className="space-y-4 p-6 sm:p-8">
            <div>
              <DialogTitle className="font-display text-2xl font-bold tracking-tight text-[#173f32] sm:text-3xl" data-testid="heritage-dialog-title">{tx(a.title)}</DialogTitle>
              <DialogDescription className="mt-1 text-sm text-[#6d786f]">{t(label[1], label[2])}{a.read_time ? ` · ${a.read_time} ${t("minute read", "মিনিটের পড়া")}` : ""}</DialogDescription>
            </div>
            <BnSoon a={a} />
            <p className="whitespace-pre-line text-[15px] leading-7 text-[#25352e]" data-testid="heritage-dialog-body">{tx(a.body)}</p>
            {a.characters?.length > 0 && (
              <p className="rounded-2xl bg-[#f4f0e5] p-4 text-sm text-[#25352e]" data-testid="heritage-dialog-characters">
                <strong className="text-[#173f32]">{t("Illustrated characters:", "চিত্রিত চরিত্র:")}</strong> {a.characters.join(", ")}. {t("These are educational illustrations, not verified historical portraits.", "এগুলো শিক্ষামূলক ছবি, যাচাই করা ঐতিহাসিক প্রতিকৃতি নয়।")}
              </p>
            )}
            {a.sources?.length > 0 && <p className="text-xs text-[#6d786f]"><strong>{t("Sources:", "সূত্র:")}</strong> {a.sources.join(" · ")}</p>}
            {a.note && <p className="text-xs italic text-[#6d786f]">{a.note}</p>}
            {a.quiz && <Quiz a={a} />}
          </div>
        </>)}
      </DialogContent>
    </Dialog>
  );
}

function Hero() {
  const { t } = useAuth();
  return (
    <section id="heritage-discover" className="relative flex min-h-[340px] items-center overflow-hidden rounded-[28px] bg-[radial-gradient(circle_at_82%_18%,rgba(228,173,67,0.38),transparent_25%),linear-gradient(120deg,#173f32_5%,#245c46_70%,#52794f)] p-8 text-white shadow-[0_16px_40px_rgba(34,47,37,0.1)] sm:p-14" data-testid="heritage-hero">
      <div className="relative z-10 max-w-[650px]">
        <p className="mb-3 text-xs font-black uppercase tracking-[0.15em] text-[#f3cf83]">{t("Language · Stories · Heritage", "ভাষা · গল্প · ঐতিহ্য")}</p>
        <h1 className="max-w-[620px] font-display text-4xl font-bold uppercase leading-[0.99] tracking-tight sm:text-5xl lg:text-6xl">{t("Discover Santhali language and heritage", "সাঁওতালি ভাষা ও ঐতিহ্য আবিষ্কার করো")}</h1>
        <p className="my-5 max-w-[540px] text-base leading-relaxed text-[#e1ece1]">{t("Explore stories about Santhali culture, festivals, community life, and the history of the Hool uprising.", "সাঁওতালি সংস্কৃতি, উৎসব, সমাজজীবন এবং হুল বিদ্রোহের ইতিহাসের গল্প ঘুরে দেখো।")}</p>
        <button type="button" onClick={() => scrollTo("heritage-stories")} data-testid="heritage-explore-button" className="inline-flex items-center gap-2 rounded-full bg-[#f4d184] px-5 py-3 font-black text-[#173f32] transition-[transform,filter] duration-150 hover:-translate-y-0.5 hover:brightness-105">
          {t("Explore the stories", "গল্পগুলো দেখো")} <ArrowDown className="h-4 w-4" />
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-0 right-[-120px] h-[260px] w-[280px] opacity-50 sm:right-[7%] sm:opacity-95" aria-hidden>
        <div className="absolute right-6 top-2.5 h-[75px] w-[75px] rounded-full bg-[#f4ce79] shadow-[0_0_0_18px_rgba(244,206,121,0.13)]" />
        <div className="absolute -bottom-[43px] -left-[100px] h-[190px] w-[380px] -rotate-12 rounded-t-[50%] bg-[#39684b]" />
        <div className="absolute -bottom-[72px] left-10 h-[190px] w-[380px] rotate-12 rounded-t-[50%] bg-[#78935c]" />
      </div>
    </section>
  );
}

function Quiz({ a }) {
  const { tx, t } = useAuth();
  const [pick, setPick] = useState(null);
  const right = pick === a.quiz.answer;
  return (
    <section className="rounded-[18px] bg-[#173f32] p-6 text-white" aria-labelledby="heritage-quiz-title" data-testid="heritage-quiz">
      <h2 id="heritage-quiz-title" className="mb-2 font-display text-lg font-bold md:text-lg">{t("Quick story check", "ছোট্ট গল্প-যাচাই")}</h2>
      <p className="mb-4 text-[#dce9df]">{tx(a.quiz.question)}</p>
      <div className="flex flex-wrap gap-2.5">
        {a.quiz.options.map((o, i) => (
          <button key={o} type="button" onClick={() => setPick(i)} data-testid={`heritage-quiz-option-${i}`}
            className={cn("rounded-full border px-4 py-2.5 transition-colors", pick === i ? (right ? "border-[#f4d184] bg-[#f4d184] font-bold text-[#173f32]" : "border-rose-300 bg-rose-400/30")
              : "border-white/30 bg-white/10 hover:bg-white/20")}>{o}</button>
        ))}
      </div>
      <p className="mt-4 flex min-h-[24px] items-center gap-2 font-black" aria-live="polite" data-testid="heritage-quiz-feedback">
        {pick !== null && (right ? <><CheckCircle2 className="h-5 w-5 text-[#f4d184]" /> {tx(a.quiz.explain)}</> : <><XCircle className="h-5 w-5 text-rose-300" /> {t("Not quite. Try another answer.", "ঠিক হয়নি। আরেকটি উত্তর চেষ্টা করো।")}</>)}
      </p>
    </section>
  );
}

function Stories({ articles, onOpen }) {
  const { t, tx } = useAuth();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const shown = useMemo(() => articles.filter((a) => (filter === "All" || a.category === filter)
    && `${tx(a.title)} ${a.category} ${tx(a.summary)}`.toLowerCase().includes(q.trim().toLowerCase())), [articles, filter, q, tx]);
  return (
    <section id="heritage-stories" className="scroll-mt-20">
      <div className="mb-4 mt-10">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#173f32] sm:text-3xl">{t("Stories to explore", "যে গল্পগুলো দেখতে পারো")}</h2>
        <p className="mt-1.5 text-sm text-[#6d786f] md:text-base">{t("Choose a story to read.", "পড়ার জন্য একটি গল্প বেছে নাও।")}</p>
      </div>
      <div className="my-5 flex flex-wrap items-center gap-2.5" aria-label={t("Search and filter stories", "গল্প খোঁজো ও বাছাই করো")}>
        <label className="relative min-w-[180px] flex-[1_1_220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6d786f]" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search stories…", "গল্প খোঁজো…")} aria-label={t("Search stories", "গল্প খোঁজো")}
            data-testid="heritage-search-input" className="w-full rounded-xl border border-[#e9e3d6] bg-[#fffdf8] py-3 pl-10 pr-4 outline-none focus:border-[#245c46]" />
        </label>
        {FILTERS.map(([key, en, bn]) => (
          <button key={key} type="button" onClick={() => setFilter(key)} data-testid={`heritage-filter-${key.toLowerCase()}`}
            className={cn("rounded-full border px-3.5 py-2.5 text-sm font-bold transition-colors", filter === key ? "border-[#173f32] bg-[#173f32] text-white" : "border-[#e9e3d6] bg-[#fffdf8] text-[#6d786f] hover:text-[#173f32]")}>
            {t(en, bn)}
          </button>
        ))}
      </div>
      <div className="grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3" data-testid="heritage-story-grid">
        {shown.length ? shown.map((a) => <StoryCard key={a.article_id} a={a} onOpen={onOpen} />) : (
          <div className="col-span-full rounded-2xl border border-dashed border-[#e9e3d6] p-8 text-center text-[#6d786f]" data-testid="heritage-empty">
            {t("No stories match that search. Try another word or category.", "এই খোঁজে কোনো গল্প মেলেনি। অন্য শব্দ বা বিভাগ চেষ্টা করো।")}
          </div>
        )}
      </div>
    </section>
  );
}

function AudioNote() {
  const { t } = useAuth();
  return (
    <section id="heritage-learn" className="mt-10 scroll-mt-20 rounded-[18px] border border-[#e6d8b8] bg-[#fff8e8] p-6" data-testid="heritage-audio-note">
      <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold text-[#173f32]"><VolumeX className="h-5 w-5" /> {t("Santhali audio", "সাঁওতালি অডিও")}</h2>
      <p className="leading-relaxed text-[#665d49]">{t("Santhali audio comes only from recordings linked to the exact Ol Chiki word and Roman transliteration, reviewed by fluent Santhali speakers. The app never uses an English computer voice to pronounce Santhali words; where no verified recording exists yet, you will see “Santhali audio coming soon”.",
        "সাঁওতালি অডিও আসে শুধু সেই রেকর্ডিং থেকে, যা নির্দিষ্ট অল চিকি শব্দ ও রোমান প্রতিবর্ণীকরণের সাথে যুক্ত এবং দক্ষ সাঁওতালি ভাষাভাষীরা যাচাই করেছেন। অ্যাপটি কখনো ইংরেজি কম্পিউটার কণ্ঠে সাঁওতালি শব্দ উচ্চারণ করে না; যাচাই করা রেকর্ডিং না থাকলে “সাঁওতালি অডিও শীঘ্রই আসছে” দেখাবে।")}</p>
    </section>
  );
}

function CultureWords({ words, stats }) {
  const { t } = useAuth();
  const [open, setOpen] = useState(null);
  if (!words.length) return null;
  return (
    <section className="mt-10 space-y-4" data-testid="heritage-culture-words">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#173f32]">{t("Words of our culture", "আমাদের সংস্কৃতির শব্দ")}</h2>
          <p className="mt-1 text-sm text-[#6d786f]">{t(`${stats.verified_words} verified words · ${stats.words_in_review} in review by fluent speakers`, `${stats.verified_words}টি যাচাই করা শব্দ · ${stats.words_in_review}টি দক্ষ ভাষাভাষীদের পর্যালোচনায়`)}</p>
        </div>
        <Link to="/contribute" data-testid="heritage-contribute-link" className="inline-flex items-center gap-2 rounded-full bg-[#173f32] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#245c46]">
          <HandHeart className="h-4 w-4" /> {t("Share a story or word", "গল্প বা শব্দ পাঠাও")}
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {words.slice(0, 6).map((w) => <WordCard key={w.vocab_id} word={w} onOpen={setOpen} />)}
      </div>
      <WordDialog word={open} onClose={() => setOpen(null)} />
    </section>
  );
}

export default function Heritage() {
  const { t } = useAuth();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => { api.get("/heritage").then((r) => setData(r.data)).catch((e) => toast.error(formatApiError(e))); }, []);
  const quiz = data?.articles.find((a) => a.quiz);

  return (
    <div className="mx-auto max-w-[1180px] text-[#25352e]" data-testid="heritage-page">
      <nav className="mb-4 flex gap-2" aria-label={t("Heritage sections", "ঐতিহ্য বিভাগ")}>
        {[["heritage-discover", "Discover", "আবিষ্কার"], ["heritage-stories", "Stories", "গল্প"], ["heritage-learn", "Learn", "শেখো"]].map(([id, en, bn]) => (
          <button key={id} type="button" onClick={() => scrollTo(id)} data-testid={`heritage-nav-${en.toLowerCase()}`} className="rounded-full px-3.5 py-2 text-sm font-bold text-[#6d786f] hover:bg-[#dce9c7] hover:text-[#173f32]">{t(en, bn)}</button>
        ))}
      </nav>
      <Hero />
      {!data ? <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-80 rounded-[20px]" />)}</div> : (<>
        <Stories articles={data.articles} onOpen={setOpen} />
        <AudioNote />
        {quiz && <div className="mt-5"><Quiz a={quiz} /></div>}
        <CultureWords words={data.culture_words} stats={data.stats} />
      </>)}
      <footer className="mt-10 rounded-[18px] bg-[#123528] px-5 py-7 text-center text-sm text-[#d8e3d9]" data-testid="heritage-footer">
        {t("A learning project about Santhali language and heritage. Stories and traditions can vary by community and region; consult Santhali knowledge holders and fluent speakers when adding content.",
          "সাঁওতালি ভাষা ও ঐতিহ্য নিয়ে একটি শিক্ষামূলক প্রকল্প। গল্প ও রীতি সমাজ ও অঞ্চলভেদে আলাদা হতে পারে; নতুন বিষয় যোগ করার সময় সাঁওতালি জ্ঞানধারী ও দক্ষ ভাষাভাষীদের পরামর্শ নাও।")}
      </footer>
      <StoryDialog a={open} onClose={() => setOpen(null)} />
    </div>
  );
}
