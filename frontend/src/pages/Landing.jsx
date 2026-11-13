import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BookOpenCheck, Mic, ShieldCheck, Languages } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";
import { Character } from "@/components/Character";

export function LangSwitcher({ className = "" }) {
  const { lang, setGuestLang } = useAuth();
  const opts = [["en", "English"], ["bn", "বাংলা"], ["sat", "ᱥᱟᱱᱛᱟᱲᱤ"]];
  return (
    <div className={`flex rounded-full border-2 border-white/40 bg-white/80 p-1 backdrop-blur ${className}`} data-testid="guest-lang-switcher">
      {opts.map(([k, l]) => (
        <button key={k} onClick={() => setGuestLang(k)} data-testid={`guest-lang-${k}`}
          className={`rounded-full px-3 py-1 text-sm font-bold ${lang === k ? "bg-emerald-600 text-white" : "text-stone-700"} ${k === "sat" ? "font-olchiki" : ""}`}>{l}</button>
      ))}
    </div>
  );
}

export default function Landing() {
  const { t } = useAuth();
  const features = [
    { icon: BookOpenCheck, title: t("Ol Chiki, step by step", "ধাপে ধাপে অল চিকি"), body: t("Letters, words and sentences with Roman pronunciation, English and Bengali.", "রোমান উচ্চারণ, ইংরেজি ও বাংলা সহ অক্ষর, শব্দ ও বাক্য।"), color: "bg-emerald-600" },
    { icon: Mic, title: t("Speak with Jili", "জিলির সাথে কথা বলো"), body: t("Role-play real conversations and record your own voice — privately.", "বাস্তব কথোপকথনের অভিনয় করো এবং নিজের কণ্ঠ রেকর্ড করো — গোপনে।"), color: "bg-orange-600" },
    { icon: ShieldCheck, title: t("Honest, reviewed content", "সৎ ও যাচাইকৃত বিষয়বস্তু"), body: t("Every Santhali word shows whether fluent reviewers have verified it.", "প্রতিটি সাঁওতালি শব্দে দেখা যায় দক্ষ পর্যালোচকরা যাচাই করেছেন কি না।"), color: "bg-amber-500" },
    { icon: Languages, title: t("Three languages", "তিনটি ভাষা"), body: t("Learn Santhali through English or Bengali, or English through Bengali or Santhali.", "ইংরেজি বা বাংলার মাধ্যমে সাঁওতালি, অথবা বাংলা বা সাঁওতালির মাধ্যমে ইংরেজি শেখো।"), color: "bg-sky-600" },
  ];
  return (
    <div className="min-h-screen bg-[var(--canvas)]" data-testid="landing-page">
      <section className="grain relative overflow-hidden">
        <img src="/characters/hero_scene.webp" alt={t("Jili, Marang and Piku in a Santhali village", "সাঁওতাল গ্রামে জিলি, মারাং ও পিকু")} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f2a1a]/90 via-[#0f2a1a]/60 to-transparent" />
        <div className="relative mx-auto flex max-w-6xl flex-col px-5 pb-16 pt-6 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <Logo light />
            <LangSwitcher className="hidden sm:flex" />
          </div>
          <div className="mt-16 max-w-xl sm:mt-24">
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-olchiki text-3xl font-bold text-amber-300">ᱡᱚᱦᱟᱨ!</motion.p>
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="mt-2 font-display text-4xl font-extrabold leading-[1.05] text-white sm:text-5xl lg:text-6xl">
              {t("Learn Santhali. Learn English.", "সাঁওতালি শেখো। ইংরেজি শেখো।")}<br />
              <span className="text-amber-300">{t("Connect through language.", "ভাষায় যুক্ত হও।")}</span>
            </motion.h1>
            <p className="mt-4 text-base text-emerald-50 md:text-lg">
              {t("A friendly course in the Ol Chiki script — with Jili, Marang and Piku cheering you on every day.", "অল চিকি লিপিতে একটি বন্ধুত্বপূর্ণ কোর্স — প্রতিদিন তোমাকে উৎসাহ দেবে জিলি, মারাং আর পিকু।")}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" data-testid="landing-get-started-button"
                className="btn-3d flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-7 py-4 text-lg font-extrabold text-stone-900 shadow-[0_5px_0_0_#b45309] hover:bg-amber-300">
                {t("Get started — it's free", "শুরু করো — বিনামূল্যে")} <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to="/login" data-testid="landing-login-button"
                className="btn-3d flex items-center justify-center rounded-2xl border-2 border-white/60 bg-white/10 px-7 py-4 text-lg font-bold text-white backdrop-blur hover:bg-white/20">
                {t("I already have an account", "আমার অ্যাকাউন্ট আছে")}
              </Link>
            </div>
            <LangSwitcher className="mt-6 w-fit sm:hidden" />
          </div>
        </div>
        <div className="saree-border relative" />
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div className="flex items-end justify-center gap-0">
            <Character name="jili" size="xl" />
            <Character name="marang" mood="happy" size="xl" className="-ml-4" />
            <Character name="piku" mood="happy" size="md" className="-ml-6 self-start" />
          </div>
          <div>
            <h2 className="font-display text-3xl font-extrabold text-stone-900 sm:text-4xl">{t("Meet your guides", "তোমার সঙ্গীদের সাথে পরিচিত হও")}</h2>
            <ul className="mt-5 space-y-4 text-base">
              <li><b className="text-emerald-700">Jili</b> — {t("teaches new words and explains every lesson.", "নতুন শব্দ শেখায় এবং প্রতিটি পাঠ বুঝিয়ে দেয়।")}</li>
              <li><b className="text-orange-700">Marang</b> — {t("brings quizzes, challenges and daily missions.", "কুইজ, চ্যালেঞ্জ আর দৈনিক মিশন নিয়ে আসে।")}</li>
              <li><b className="text-amber-600">Piku</b> — {t("gives hints and celebrates every win with you.", "সংকেত দেয় এবং তোমার প্রতিটি জয় উদযাপন করে।")}</li>
            </ul>
          </div>
        </div>
        <div className="stagger mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[0_5px_0_0_#e7e5e4]">
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${f.color}`}><f.icon className="h-6 w-6" /></span>
              <h3 className="mt-4 font-display text-xl font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-stone-600">{f.body}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="leaf-pattern px-5 py-8 text-center text-sm text-emerald-100">
        <p className="font-olchiki text-lg text-amber-300">ᱡᱚᱦᱟᱨ · ᱥᱟᱨᱦᱟᱣ</p>
        <p className="mt-1">{t("Johar Languages — a cultural-preservation project for the Santhali language.", "জোহার ল্যাঙ্গুয়েজেস — সাঁওতালি ভাষা সংরক্ষণের একটি সাংস্কৃতিক উদ্যোগ।")}</p>
      </footer>
    </div>
  );
}
