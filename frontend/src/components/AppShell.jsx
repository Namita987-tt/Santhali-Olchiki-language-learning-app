import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Home, Route as RouteIcon, BookText, MessagesSquare, User, Mic, Type, Landmark, HandHelping, Settings, ShieldCheck, Menu, WifiOff, LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";
import { StatChips } from "@/components/StatChips";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function useNav() {
  const { t, user } = useAuth();
  const main = [
    { to: "/home", icon: Home, label: t("Home", "হোম"), id: "home" },
    { to: "/learn", icon: RouteIcon, label: t("Learn", "শেখো"), id: "learn" },
    { to: "/vocabulary", icon: BookText, label: t("Words", "শব্দ"), id: "vocab" },
    { to: "/speak", icon: MessagesSquare, label: t("Speak with Jili", "জিলির সাথে কথা"), short: t("Speak", "কথা"), id: "speak" },
    { to: "/profile", icon: User, label: t("Profile", "প্রোফাইল"), id: "profile" },
  ];
  const more = [
    { to: "/speaking", icon: Mic, label: t("Speaking practice", "কথা বলার অনুশীলন"), id: "speaking" },
    { to: "/alphabet", icon: Type, label: t("Ol Chiki alphabet", "অল চিকি বর্ণমালা"), id: "alphabet" },
    { to: "/heritage", icon: Landmark, label: t("Our Language, Our Heritage", "আমাদের ভাষা, আমাদের ঐতিহ্য"), id: "heritage" },
    { to: "/contribute", icon: HandHelping, label: t("Contribute", "অবদান রাখো"), id: "contribute" },
    { to: "/settings", icon: Settings, label: t("Settings", "সেটিংস"), id: "settings" },
  ];
  if (user && ["admin", "reviewer"].includes(user.role)) more.push({ to: "/admin", icon: ShieldCheck, label: t("Admin dashboard", "অ্যাডমিন ড্যাশবোর্ড"), id: "admin" });
  return { main, more };
}

function OfflineBanner() {
  const { t } = useAuth();
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  if (!offline) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-stone-800 px-3 py-2 text-sm font-semibold text-white" data-testid="offline-banner">
      <WifiOff className="h-4 w-4" /> {t("You are offline. Progress will save when you reconnect.", "তুমি অফলাইনে আছ। সংযোগ ফিরলে অগ্রগতি সংরক্ষিত হবে।")}
    </div>
  );
}

function RailLink({ item }) {
  return (
    <NavLink to={item.to} data-testid={`nav-${item.id}-link`}
      className={({ isActive }) => cn("flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-bold transition-colors",
        isActive ? "bg-emerald-50 text-emerald-800 ring-2 ring-emerald-200" : "text-stone-600 hover:bg-stone-100")}>
      <item.icon className="h-5 w-5" /> {item.label}
    </NavLink>
  );
}

export default function AppShell() {
  const { main, more } = useNav();
  const { t, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--canvas)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r-2 border-stone-200 bg-white/90 px-3 py-5 backdrop-blur lg:flex">
        <Logo to="/home" className="px-2" />
        <div className="saree-border saree-border-thin mx-2 mt-4 rounded-full" />
        <nav className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto no-scrollbar">
          {main.map((i) => <RailLink key={i.to} item={i} />)}
          <div className="my-2 h-px bg-stone-200" />
          {more.map((i) => <RailLink key={i.to} item={i} />)}
        </nav>
        <button onClick={async () => { await logout(); navigate("/"); }} data-testid="nav-logout-button"
          className="mt-2 flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-bold text-stone-500 hover:bg-red-50 hover:text-red-700">
          <LogOut className="h-5 w-5" /> {t("Log out", "লগ আউট")}
        </button>
      </aside>

      <div className="lg:pl-64">
        <OfflineBanner />
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b-2 border-stone-200/70 bg-[var(--canvas)]/90 px-4 py-2.5 backdrop-blur-md lg:justify-end lg:px-8">
          <Logo to="/home" size="sm" className="lg:hidden [&_span_span:last-child]:hidden [&_.font-olchiki]:hidden" />
          <StatChips compact className="sm:hidden" />
          <StatChips className="hidden sm:flex" />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-stone-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" data-testid="bottom-nav">
        <div className="grid grid-cols-6">
          {main.map((i) => (
            <NavLink key={i.to} to={i.to} data-testid={`tab-${i.id}-link`}
              className={({ isActive }) => cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold", isActive ? "text-emerald-700" : "text-stone-500")}>
              {({ isActive }) => (<>
                <span className={cn("rounded-xl p-1.5 transition-colors", isActive && "bg-emerald-100")}><i.icon className="h-5 w-5" /></span>
                <span className="truncate">{i.short || i.label}</span>
              </>)}
            </NavLink>
          ))}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold text-stone-500" data-testid="tab-more-button">
                <span className="rounded-xl p-1.5"><Menu className="h-5 w-5" /></span>{t("More", "আরও")}
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-3xl pb-8">
              <SheetHeader><SheetTitle className="font-display text-xl">{t("More", "আরও")}</SheetTitle></SheetHeader>
              <div className="mt-3 grid gap-1" onClick={() => setOpen(false)}>
                {more.map((i) => <RailLink key={i.to} item={{ ...i, id: `more-${i.id}` }} />)}
                <button onClick={async () => { await logout(); navigate("/"); }} data-testid="more-logout-button"
                  className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-bold text-red-600 hover:bg-red-50">
                  <LogOut className="h-5 w-5" /> {t("Log out", "লগ আউট")}
                </button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </div>
  );
}
