import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Flame, Zap, BookText, Heart, MessagesSquare, Settings, ShieldCheck, Lock } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { DynIcon } from "@/components/DynIcon";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const card = "rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[0_5px_0_0_#e7e5e4]";
const BADGE_BG = { emerald: "bg-emerald-500", terracotta: "bg-orange-600", gold: "bg-amber-400", sky: "bg-sky-500", rose: "bg-rose-500" };

function Header({ user, t }) {
  const lv = user.level || {};
  return (
    <section className="grain relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-emerald-700 to-emerald-900 p-6 text-white" data-testid="profile-header">
      <div className="saree-border absolute inset-x-0 bottom-0" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        {user.picture ? <img src={user.picture} alt="" className="h-20 w-20 rounded-3xl border-4 border-white/30 object-cover" />
          : <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-400 font-display text-3xl font-extrabold text-stone-900">{(user.name || "?")[0].toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-3xl font-extrabold sm:text-4xl" data-testid="profile-name">{user.name}</h1>
          <p className="truncate text-sm text-emerald-100" data-testid="profile-email">{user.email}</p>
          {user.role === "admin" && <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-extrabold uppercase text-stone-900" data-testid="profile-admin-badge"><ShieldCheck className="h-3.5 w-3.5" />Admin</span>}
          <div className="mt-3 flex items-center gap-3">
            <span className="font-display text-lg font-extrabold" data-testid="profile-level">{t("Level", "স্তর")} {lv.level}</span>
            <Progress value={lv.xp_for_next ? (lv.xp_into_level / lv.xp_for_next) * 100 : 0} className="h-3 max-w-xs flex-1 bg-white/20 [&>div]:bg-amber-300" />
            <span className="text-xs font-bold text-emerald-100">{lv.xp_into_level}/{lv.xp_for_next} XP</span>
          </div>
        </div>
        <Link to="/settings" className="btn-3d flex items-center gap-2 self-start rounded-2xl bg-white/15 px-4 py-2.5 font-bold backdrop-blur hover:bg-white/25" data-testid="profile-settings-link"><Settings className="h-4 w-4" />{t("Settings", "সেটিংস")}</Link>
      </div>
    </section>
  );
}

function Stats({ user, sum, t }) {
  const items = [
    [Flame, user.streak?.current ?? 0, t("Day streak", "টানা দিন"), "bg-orange-100 text-orange-600", "streak"],
    [Zap, user.xp_total ?? 0, t("Total XP", "মোট XP"), "bg-amber-100 text-amber-600", "xp"],
    [BookText, sum?.words_learned ?? 0, t("Words learned", "শেখা শব্দ"), "bg-sky-100 text-sky-700", "words"],
    [Heart, sum?.favourites ?? 0, t("Saved words", "সংরক্ষিত শব্দ"), "bg-rose-100 text-rose-600", "saved"],
    [MessagesSquare, sum?.conversations ?? 0, t("Conversations", "কথোপকথন"), "bg-emerald-100 text-emerald-700", "convos"],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map(([Icon, v, label, cls, id]) => (
        <div key={id} className={cn(card, "flex items-center gap-3 p-4")} data-testid={`profile-stat-${id}`}>
          <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", cls)}><Icon className="h-5 w-5" /></span>
          <div><p className="font-display text-2xl font-extrabold leading-none">{v}</p><p className="text-xs font-semibold text-stone-500">{label}</p></div>
        </div>
      ))}
    </div>
  );
}

function CourseProgress({ sum, t }) {
  return (
    <section className={card} data-testid="profile-course-progress">
      <h2 className="font-display text-xl font-extrabold">{t("Course progress", "কোর্সের অগ্রগতি")}</h2>
      {[["santhali", "ᱥᱟᱱᱛᱟᱲᱤ Santhali", "[&>div]:bg-emerald-500"], ["english", t("English", "ইংরেজি"), "[&>div]:bg-sky-500"]].map(([k, l, c]) => {
        const p = sum?.[k] || { completed: 0, total: 0 };
        return (
          <div key={k} className="mt-4" data-testid={`profile-progress-${k}`}>
            <div className="flex justify-between text-sm font-bold"><span className={k === "santhali" ? "font-olchiki" : ""}>{l}</span><span className="text-stone-500">{p.completed}/{p.total}</span></div>
            <Progress value={p.total ? (p.completed / p.total) * 100 : 0} className={cn("mt-1.5 h-3 bg-stone-200", c)} />
          </div>
        );
      })}
    </section>
  );
}

function XpChart({ series, t }) {
  return (
    <section className={cn(card, "lg:col-span-2")} data-testid="profile-xp-chart">
      <h2 className="font-display text-xl font-extrabold">{t("XP in the last 14 days", "গত ১৪ দিনের XP")}</h2>
      <div className="mt-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={series}>
            <XAxis dataKey="date" tickFormatter={(d) => d.slice(8)} tickLine={false} axisLine={false} fontSize={11} />
            <Tooltip cursor={{ fill: "#f5f5f4" }} formatter={(v) => [`${v} XP`, ""]} />
            <Bar dataKey="xp" fill="#16a34a" radius={[8, 8, 2, 2]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Badges({ badges, t, tx }) {
  return (
    <section className={card} data-testid="profile-badges">
      <h2 className="font-display text-xl font-extrabold">{t("Badges", "ব্যাজ")} · {badges.filter((b) => b.earned).length}/{badges.length}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((b) => (
          <div key={b.badge_id} className={cn("flex items-center gap-3 rounded-2xl border-2 p-3", b.earned ? "border-amber-300 bg-amber-50" : "border-stone-200")} data-testid={`badge-${b.badge_id}`}>
            <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white", b.earned ? BADGE_BG[b.color] || "bg-amber-400" : "bg-stone-200 text-stone-400")}>
              {b.earned ? <DynIcon name={b.icon} className="h-6 w-6" /> : <Lock className="h-5 w-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{tx(b.title)}</p>
              <p className="text-xs text-stone-500">{tx(b.description)}</p>
              {!b.earned && <Progress value={(b.progress / b.target) * 100} className="mt-1.5 h-1.5 bg-stone-200 [&>div]:bg-amber-400" />}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Profile() {
  const { user, t, tx } = useAuth();
  const [sum, setSum] = useState(null);
  const [xp, setXp] = useState(null);
  const [badges, setBadges] = useState(null);
  useEffect(() => {
    api.get("/me/progress-summary").then((r) => setSum(r.data)).catch(() => setSum({}));
    api.get("/me/xp-history").then((r) => setXp(r.data.series)).catch(() => setXp([]));
    api.get("/me/achievements").then((r) => setBadges(r.data)).catch(() => setBadges([]));
  }, []);
  return (
    <div className="space-y-5" data-testid="profile-page">
      <Header user={user} t={t} />
      <Stats user={user} sum={sum} t={t} />
      <div className="grid gap-5 lg:grid-cols-3">
        <CourseProgress sum={sum} t={t} />
        {xp ? <XpChart series={xp} t={t} /> : <Skeleton className="h-60 rounded-3xl lg:col-span-2" />}
      </div>
      {badges ? <Badges badges={badges} t={t} tx={tx} /> : <Skeleton className="h-60 rounded-3xl" />}
    </div>
  );
}
