import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";
import { Character } from "@/components/Character";
import { LangSwitcher } from "@/pages/Landing";

export function AuthLayout({ title, subtitle, character = "jili", mood = "neutral", children, testId }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2" data-testid={testId}>
      <div className="relative hidden overflow-hidden lg:block">
        <img src="/characters/hero_scene.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f2a1a]/85 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="font-olchiki text-3xl text-amber-300">ᱚᱞ ᱪᱤᱠᱤ</p>
          <p className="mt-2 max-w-md font-display text-3xl font-bold leading-tight">Our language, our heritage — আমাদের ভাষা, আমাদের ঐতিহ্য।</p>
        </div>
      </div>
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-2"><Logo /><LangSwitcher className="hidden sm:flex" /></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <Character name={character} mood={mood} size="md" bubble={subtitle} className="mb-6" />
          <h1 className="font-display text-3xl font-extrabold text-stone-900 sm:text-4xl">{title}</h1>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function GoogleButton() {
  const { t } = useAuth();
  const go = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/home";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };
  return (
    <button type="button" onClick={go} data-testid="auth-google-button"
      className="btn-3d flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-stone-300 bg-white px-5 py-3.5 font-bold text-stone-800 shadow-[0_4px_0_0_#d6d3d1] hover:bg-stone-50">
      <svg viewBox="0 0 48 48" className="h-5 w-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z" /></svg>
      {t("Continue with Google", "Google দিয়ে চালিয়ে যাও")}
    </button>
  );
}

export function OrLine() {
  const { t } = useAuth();
  return (
    <div className="my-5 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-stone-400">
      <span className="h-px flex-1 bg-stone-300" />{t("or", "অথবা")}<span className="h-px flex-1 bg-stone-300" />
    </div>
  );
}

export const inputCls = "h-12 rounded-2xl border-2 bg-white text-base";
export const primaryBtn = "btn-3d flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-lg font-extrabold text-white shadow-[0_4px_0_0_#166534] hover:bg-emerald-700 disabled:opacity-60";
export const linkCls = "font-bold text-emerald-700 hover:underline";
export { Link };
