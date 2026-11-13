import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Mic, MessagesSquare, RotateCcw, Swords, Trophy, Landmark, Flame, Zap, Heart, Crown, BookCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { ProgressRing } from "@/components/ProgressRing";
import { AudioButton } from "@/components/AudioButton";
import { StatusBadge } from "@/components/StatusBadge";
import { DynIcon } from "@/components/DynIcon";
import { Picture, satAudio, enAudio } from "@/components/WordCard";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

const card = "rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[0_5px_0_0_#e7e5e4]";

function Stat({ icon: Icon, value, label, cls, testId }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/80 px-3 py-2.5" data-testid={testId}>
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${cls}`}><Icon className="h-5 w-5" /></span>
      <div><p className="font-display text-xl font-extrabold leading-none">{value}</p><p className="text-xs font-semibold text-stone-500">{label}</p></div>
    </div>
  );
}

export default function Home() {
  const { user, t, tx } = useAuth();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/home").then((r) => setD(r.data)).catch(() => setD(false)); }, []);

  if (d === null) return <div className="grid gap-4 md:grid-cols-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-44 rounded-3xl" />)}</div>;
  if (!d) return <p className="text-center text-stone-600">{t("Could not load your dashboard. Please refresh.", "ড্যাশবোর্ড লোড হয়নি। আবার চেষ্টা করো।")}</p>;

  const first = (user.name || "").split(" ")[0];
  const w = d.word_of_day;
  const cl = d.continue_lesson;
  const pct = d.course_progress.total ? Math.round((d.course_progress.completed / d.course_progress.total) * 100) : 0;
  const isSat = d.course_slug === "santhali";

  return (
    <div className="space-y-6" data-testid="home-page">
      <section className="grain relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-700 to-emerald-900 p-5 text-white sm:p-7">
        <div className="saree-border absolute inset-x-0 bottom-0" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-lg">
            <p className="font-olchiki text-xl text-amber-300">ᱡᱚᱦᱟᱨ!</p>
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl" data-testid="home-welcome">{t(`Johar, ${first}!`, `জোহার, ${first}!`)}</h1>
            <p className="mt-1 text-emerald-100">{d.today_xp >= d.daily_goal ? t("Daily goal reached! Every extra minute helps your memory.", "আজকের লক্ষ্য পূরণ! প্রতিটি বাড়তি মিনিট স্মৃতিকে শক্ত করে।")
              : t("A little every day keeps a language alive.", "প্রতিদিন একটু করে শিখলেই ভাষা বেঁচে থাকে।")}</p>
            <div className="mt-5 grid grid-cols-2 gap-2 text-stone-900 sm:grid-cols-4">
              <Stat icon={Flame} value={user.streak?.current ?? 0} label={t("day streak", "টানা দিন")} cls="bg-orange-100 text-orange-600" testId="home-stat-streak" />
              <Stat icon={Zap} value={user.xp_total} label="XP" cls="bg-amber-100 text-amber-600" testId="home-stat-xp" />
              <Stat icon={Heart} value={`${user.hearts?.count}/${user.hearts?.max}`} label={t("hearts", "হার্ট")} cls="bg-rose-100 text-rose-600" testId="home-stat-hearts" />
              <Stat icon={Crown} value={`Lv ${user.level?.level}`} label={`${user.level?.xp_into_level}/${user.level?.xp_for_next} XP`} cls="bg-emerald-100 text-emerald-700" testId="home-stat-level" />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ProgressRing value={d.today_xp} max={d.daily_goal} size={132} track="rgba(255,255,255,.2)" color="#facc15" testId="home-daily-goal">
              <span className="font-display text-3xl font-extrabold">{d.today_xp}</span>
              <span className="text-xs font-bold text-emerald-100">/ {d.daily_goal} XP {t("today", "আজ")}</span>
            </ProgressRing>
            <Character name="jili" mood={d.today_xp >= d.daily_goal ? "happy" : "neutral"} size="lg" className="hidden sm:flex" />
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className={`${card} lg:col-span-2`} data-testid="home-continue-card">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">{isSat ? t("Santhali course", "সাঁওতালি কোর্স") : t("English course", "ইংরেজি কোর্স")} · {d.lessons_completed} {t("lessons completed", "পাঠ সম্পূর্ণ")}</p>
          {cl ? (<>
            <h2 className="mt-1 font-display text-2xl font-extrabold">{tx(cl.title)}</h2>
            <p className="text-sm text-stone-500">{tx(cl.unit_title)}</p>
          </>) : <h2 className="mt-1 font-display text-2xl font-extrabold">{t("You've finished every available lesson!", "সব উপলব্ধ পাঠ শেষ!")}</h2>}
          <div className="mt-4 flex items-center gap-3">
            <Progress value={pct} className="h-3 flex-1 bg-stone-200 [&>div]:bg-emerald-500" data-testid="home-course-progress" />
            <span className="text-sm font-bold text-stone-600">{d.course_progress.completed}/{d.course_progress.total}</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => navigate(cl ? `/lesson/${cl.lesson_id}` : "/practice/review")} data-testid="home-continue-button"
              className="btn-3d flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-lg font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700">
              {cl ? t("Continue learning", "শেখা চালিয়ে যাও") : t("Revise words", "শব্দ পুনরাবৃত্তি")} <ArrowRight className="h-5 w-5" />
            </button>
            <Link to="/learn" className="btn-3d rounded-2xl border-2 border-stone-300 bg-white px-5 py-3.5 font-bold text-stone-700" data-testid="home-view-path">{t("View lesson path", "পাঠের পথ দেখো")}</Link>
          </div>
        </section>

        <section className={`${card} relative overflow-hidden bg-amber-50`} data-testid="home-daily-challenge">
          <Character name="marang" mood="happy" size="md" float className="absolute -bottom-2 right-2" />
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-700"><Swords className="h-4 w-4" />{t("Daily challenge", "দৈনিক চ্যালেঞ্জ")}</p>
          <h3 className="mt-1 max-w-[60%] font-display text-xl font-bold">{d.daily_claimed ? t("Done for today — come back tomorrow!", "আজকের মতো শেষ — কাল আবার এসো!") : t("6 quick questions from Marang", "মারাং-এর ৬টি ঝটপট প্রশ্ন")}</h3>
          <button onClick={() => navigate("/practice/daily")} data-testid="home-daily-challenge-button"
            className="btn-3d mt-4 rounded-2xl bg-amber-400 px-5 py-3 font-extrabold text-stone-900 shadow-[0_4px_0_0_#b45309] hover:bg-amber-300">
            {d.daily_claimed ? t("Play again", "আবার খেলো") : t("Start challenge", "চ্যালেঞ্জ শুরু")}
          </button>
        </section>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {w && (
          <section className={card} data-testid="home-word-of-day">
            <div className="flex items-center justify-between"><p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">{t("Vocabulary of the day", "আজকের শব্দ")}</p><StatusBadge status={w.status} /></div>
            <div className="mt-3 flex items-center gap-4">
              <Picture word={w} className="text-5xl" />
              <div className="min-w-0">
                {w.santali && <p className="font-olchiki text-3xl font-bold text-emerald-900">{w.santali}</p>}
                {w.roman && <p className="italic text-orange-700">{w.roman}</p>}
                <p className="font-semibold">{w.english} · <span className="font-bengali">{w.bengali}</span></p>
              </div>
            </div>
            <div className="mt-3 flex gap-2"><AudioButton spec={w.santali ? satAudio(w) : enAudio(w)} testId="home-wod-audio" showSlow /></div>
          </section>
        )}
        <section className={card} data-testid="home-speaking-shortcut">
          <p className="text-xs font-extrabold uppercase tracking-wider text-rose-700">{t("Speaking practice", "কথা বলার অনুশীলন")}</p>
          <div className="mt-2 flex items-center gap-3"><Character name="jili" size="sm" float={false} /><p className="font-display text-lg font-bold">{t("Listen, record your voice and compare.", "শোনো, নিজের কণ্ঠ রেকর্ড করো, তুলনা করো।")}</p></div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/speaking" className="btn-3d flex items-center gap-2 rounded-2xl bg-rose-500 px-4 py-2.5 font-bold text-white shadow-[0_4px_0_0_#be123c]" data-testid="home-speaking-button"><Mic className="h-4 w-4" />{t("Practise", "অনুশীলন")}</Link>
            <Link to="/speak" className="btn-3d flex items-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-4 py-2.5 font-bold text-stone-700" data-testid="home-speak-jili-button"><MessagesSquare className="h-4 w-4" />{t("Speak with Jili", "জিলির সাথে কথা")}</Link>
          </div>
        </section>
        <section className={card} data-testid="home-review-card">
          <p className="text-xs font-extrabold uppercase tracking-wider text-violet-700">{t("Smart revision", "স্মার্ট পুনরাবৃত্তি")}</p>
          <p className="mt-2 font-display text-lg font-bold">{d.review_due > 0 ? t(`${d.review_due} words are ready to revise`, `${d.review_due}টি শব্দ পুনরাবৃত্তির জন্য তৈরি`) : t(`${d.words_learned} words learned so far`, `এখন পর্যন্ত ${d.words_learned}টি শব্দ শেখা`)}</p>
          <p className="text-sm text-stone-500">{t("Words you miss come back sooner; words you know come back later.", "ভুল হওয়া শব্দ তাড়াতাড়ি ফেরে, জানা শব্দ পরে ফেরে।")}</p>
          <button onClick={() => navigate("/practice/review")} data-testid="home-review-button"
            className="btn-3d mt-4 flex items-center gap-2 rounded-2xl bg-violet-600 px-4 py-2.5 font-bold text-white shadow-[0_4px_0_0_#5b21b6]"><RotateCcw className="h-4 w-4" />{t("Revise now", "এখন পুনরাবৃত্তি করো")}</button>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className={`${card} lg:col-span-2`} data-testid="home-missions">
          <h2 className="font-display text-xl font-extrabold">{t("Daily missions", "দৈনিক মিশন")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {d.missions.map((m) => {
              const done = m.progress >= m.target;
              return (
                <div key={m.mission_id} className={`flex items-center gap-3 rounded-2xl border-2 p-3 ${done ? "border-emerald-300 bg-emerald-50" : "border-stone-200"}`} data-testid={`mission-${m.mission_id}`}>
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${done ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-600"}`}>{done ? <BookCheck className="h-5 w-5" /> : <DynIcon name={m.icon} className="h-5 w-5" />}</span>
                  <div className="min-w-0 flex-1"><p className="text-sm font-bold">{tx(m.title)}</p>
                    <Progress value={(m.progress / m.target) * 100} className="mt-1.5 h-2 bg-stone-200 [&>div]:bg-amber-400" /></div>
                  <span className="text-xs font-bold text-stone-500">{m.progress}/{m.target}</span>
                </div>
              );
            })}
          </div>
          <h3 className="mt-5 font-display text-lg font-bold">{t("Weekly challenges", "সাপ্তাহিক চ্যালেঞ্জ")}</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {d.weekly.map((c) => (
              <div key={c.challenge_id} className="rounded-2xl bg-sky-50 p-3" data-testid={`weekly-${c.challenge_id}`}>
                <p className="text-sm font-bold text-sky-900">{tx(c.title)}</p>
                <div className="mt-1.5 flex items-center gap-2"><Progress value={(c.progress / c.target) * 100} className="h-2 flex-1 bg-sky-100 [&>div]:bg-sky-500" /><span className="text-xs font-bold text-sky-700">{c.progress}/{c.target}</span></div>
              </div>
            ))}
          </div>
        </section>
        <section className={card} data-testid="home-achievements">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold"><Trophy className="h-5 w-5 text-amber-500" />{t("Achievements", "অর্জন")}</h2>
            <span className="text-sm font-bold text-stone-500">{d.badges_earned}/{d.badges_total}</span>
          </div>
          {d.recent_badges.length ? (
            <ul className="mt-3 space-y-2">{d.recent_badges.map((b) => (
              <li key={b.badge_id} className="flex items-center gap-3 rounded-2xl bg-amber-50 p-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400"><DynIcon name={b.icon} className="h-5 w-5" /></span><span className="font-bold">{tx(b.title)}</span></li>
            ))}</ul>
          ) : (
            <div className="mt-3 flex items-center gap-3"><Character name="piku" mood="hint" size="sm" float={false} /><p className="text-sm text-stone-600">{t("Finish your first lesson to earn “First Johar”!", "প্রথম পাঠ শেষ করে “প্রথম জোহার” ব্যাজ জেতো!")}</p></div>
          )}
          <Link to="/profile" className="mt-4 inline-flex items-center gap-1 font-bold text-emerald-700" data-testid="home-achievements-link">{t("See all badges", "সব ব্যাজ দেখো")} <ArrowRight className="h-4 w-4" /></Link>
        </section>
      </div>

      <Link to="/heritage" className="grain relative flex items-center justify-between gap-4 overflow-hidden rounded-[2rem] bg-orange-700 p-6 text-white" data-testid="home-heritage-banner">
        <div><p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-200"><Landmark className="h-4 w-4" />{t("Our Language, Our Heritage", "আমাদের ভাষা, আমাদের ঐতিহ্য")}</p>
          <p className="mt-1 font-display text-2xl font-bold">{t("Discover the story of Ol Chiki and Santhali", "অল চিকি ও সাঁওতালির গল্প জানো")}</p></div>
        <span className="font-olchiki text-5xl text-amber-200">ᱚᱞ</span>
      </Link>
    </div>
  );
}
