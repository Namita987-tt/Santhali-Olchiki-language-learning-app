import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Check, Star, Lock, Sprout, ExternalLink, Play, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const UNIT_COLORS = {
  emerald: "from-emerald-600 to-emerald-800", terracotta: "from-orange-600 to-orange-800", gold: "from-amber-500 to-amber-700",
  sky: "from-sky-600 to-sky-800", rose: "from-rose-500 to-rose-700",
};
const OFFSETS = [0, 44, 72, 44, 0, -44, -72, -44];
const NODE = {
  completed: "bg-emerald-500 border-emerald-700 text-white shadow-[0_6px_0_0_#15803d]",
  current: "node-current bg-amber-400 border-amber-600 text-stone-900 shadow-[0_6px_0_0_#b45309]",
  locked: "bg-stone-300 border-stone-400 text-stone-500 shadow-[0_6px_0_0_#a8a29e]",
  empty: "border-dashed bg-white border-stone-300 text-stone-400 shadow-[0_6px_0_0_#e7e5e4]",
  link: "bg-sky-500 border-sky-700 text-white shadow-[0_6px_0_0_#0369a1]",
};
const ICON = { completed: Check, current: Star, locked: Lock, empty: Sprout, link: ExternalLink };

function LessonNode({ lesson, index }) {
  const { t, tx } = useAuth();
  const navigate = useNavigate();
  const Icon = ICON[lesson.state];
  const offset = OFFSETS[index % OFFSETS.length];
  const start = () => (lesson.state === "link" ? navigate(lesson.link) : navigate(`/lesson/${lesson.lesson_id}`));
  return (
    <div className="flex flex-col items-center" style={{ transform: `translateX(${offset}px)` }}>
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" data-testid={`lesson-node-${lesson.lesson_id}`} aria-label={tx(lesson.title)}
            className={cn("relative flex h-[76px] w-[76px] items-center justify-center rounded-full border-4 transition-transform hover:scale-105 active:scale-95", NODE[lesson.state])}>
            <Icon className={cn("h-8 w-8", lesson.state === "current" && "fill-stone-900/10")} />
            {lesson.state === "current" && <span className="absolute -top-9 whitespace-nowrap rounded-xl border-2 border-amber-300 bg-white px-3 py-1 text-xs font-extrabold uppercase text-amber-700 shadow">{t("Start", "শুরু")}</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 rounded-3xl border-2 p-4" data-testid={`lesson-popover-${lesson.lesson_id}`}>
          <p className="font-display text-lg font-bold">{tx(lesson.title)}</p>
          {lesson.state === "empty" ? (<>
            <p className="mt-1 text-sm text-stone-600">{t("This lesson is waiting for words checked by fluent Santhali speakers. You can help!", "এই পাঠটি দক্ষ সাঁওতালি ভাষাভাষীদের যাচাই করা শব্দের অপেক্ষায়। তুমিও সাহায্য করতে পারো!")}</p>
            <Link to="/contribute" className="mt-3 block rounded-2xl bg-stone-100 px-4 py-2.5 text-center font-bold text-stone-700" data-testid="lesson-popover-contribute">{t("Suggest words", "শব্দ প্রস্তাব করো")}</Link>
          </>) : lesson.state === "locked" ? (
            <p className="mt-1 text-sm text-stone-600">{t("Complete the lessons before this one to unlock it.", "আগের পাঠগুলো শেষ করলে এটি খুলবে।")}</p>
          ) : (<>
            <p className="mt-1 text-sm text-stone-600">
              {lesson.state === "link" ? t("Opens a practice area.", "একটি অনুশীলন পাতা খুলবে।")
                : `${lesson.word_count ? `${lesson.word_count} ${t("words", "শব্দ")}` : ""}${lesson.question_count ? ` ${lesson.question_count} ${t("questions", "প্রশ্ন")}` : ""}`}
              {lesson.best_accuracy != null && ` · ${t("best", "সেরা")} ${Math.round(lesson.best_accuracy * 100)}%`}
            </p>
            <button onClick={start} data-testid="lesson-start-button"
              className="btn-3d mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-extrabold text-white shadow-[0_4px_0_0_#166534]">
              <Play className="h-4 w-4" /> {lesson.state === "completed" ? t("Practise again", "আবার অনুশীলন") : lesson.state === "link" ? t("Open", "খোলো") : t("Start lesson", "পাঠ শুরু")}
            </button>
          </>)}
        </PopoverContent>
      </Popover>
      <p className="mt-3 max-w-[9rem] text-center text-xs font-bold text-stone-600">{tx(lesson.title)}</p>
    </div>
  );
}

export default function Learn() {
  const { user, t, tx } = useAuth();
  const [params, setParams] = useSearchParams();
  const defaultCourse = (user.settings?.direction || "sat").startsWith("sat") ? "santhali" : "english";
  const course = params.get("course") || defaultCourse;
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    api.get(`/courses/${course}/path`).then((r) => setData(r.data)).catch((e) => { toast.error(formatApiError(e)); setData(false); });
  }, [course]);

  return (
    <div className="mx-auto max-w-2xl" data-testid="learn-page">
      <div className="mb-6 flex rounded-2xl border-2 border-stone-200 bg-white p-1" data-testid="course-switcher">
        {[["santhali", "ᱥᱟᱱᱛᱟᱲᱤ Santhali"], ["english", t("English", "ইংরেজি")]].map(([k, l]) => (
          <button key={k} onClick={() => setParams({ course: k })} data-testid={`course-tab-${k}`}
            className={cn("flex-1 rounded-xl px-4 py-2.5 font-bold transition-colors", course === k ? "bg-emerald-600 text-white" : "text-stone-600 hover:bg-stone-100", k === "santhali" && "font-olchiki")}>{l}</button>
        ))}
      </div>
      {data === null && <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-3xl" />)}</div>}
      {data && data.units.map((u, ui) => (
        <section key={u.unit_id} className="mb-10" data-testid={`unit-${u.unit_id}`}>
          <div className={cn("grain relative overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-lg", UNIT_COLORS[u.color] || UNIT_COLORS.emerald)}>
            <p className="text-xs font-extrabold uppercase tracking-widest text-white/70">{t("Unit", "ইউনিট")} {ui + 1}</p>
            <h2 className="font-display text-2xl font-extrabold">{tx(u.title)}</h2>
            {tx(u.description) && <p className="text-sm text-white/85">{tx(u.description)}</p>}
            <p className="mt-2 flex items-center gap-1 text-xs font-bold text-white/80"><BookOpen className="h-3.5 w-3.5" />{u.lessons.filter((l) => l.state === "completed").length}/{u.lessons.filter((l) => !["empty", "link"].includes(l.state)).length} {t("done", "সম্পূর্ণ")}</p>
            <div className="saree-border saree-border-thin absolute inset-x-0 bottom-0" />
          </div>
          <div className="relative mt-8 flex flex-col items-center gap-8">
            {ui % 2 === 0 ? <Character name="jili" size="md" className="pointer-events-none absolute -left-2 top-6 hidden sm:flex" />
              : <Character name="marang" mood="neutral" size="md" className="pointer-events-none absolute -right-2 top-16 hidden sm:flex" />}
            {u.lessons.map((l, i) => <LessonNode key={l.lesson_id} lesson={l} index={i} />)}
          </div>
        </section>
      ))}
      {data && course === "santhali" && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900" data-testid="learn-review-notice">
          {t("All Santhali content is marked with its review status. Words shown as “Needs Review” are starter entries awaiting confirmation by fluent speakers.",
            "সব সাঁওতালি বিষয়বস্তুতে পর্যালোচনার অবস্থা দেখানো হয়। “পর্যালোচনা বাকি” চিহ্নিত শব্দগুলো দক্ষ ভাষাভাষীদের নিশ্চিতকরণের অপেক্ষায় থাকা প্রাথমিক শব্দ।")}
        </p>
      )}
    </div>
  );
}
