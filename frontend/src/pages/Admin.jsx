import { NavLink, Route, Routes } from "react-router-dom";
import { ShieldCheck, Landmark, AudioLines } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { StoriesAdmin } from "@/components/admin/StoriesAdmin";
import { WordAudioAdmin } from "@/components/admin/WordAudioAdmin";
import { cn } from "@/lib/utils";

const TABS = [["/admin", "Heritage stories", Landmark, "stories"], ["/admin/audio", "Word audio", AudioLines, "audio"]];

export default function Admin() {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-5xl space-y-6" data-testid="admin-page">
      <header>
        <h1 className="flex items-center gap-2 font-display text-3xl font-bold text-stone-900 sm:text-4xl"><ShieldCheck className="h-8 w-8 text-emerald-600" /> Admin dashboard</h1>
        <p className="mt-1 text-sm text-stone-600" data-testid="admin-signed-in-as">Signed in as {user.email} with Google · only this account has admin access</p>
      </header>
      <nav className="no-scrollbar flex gap-2 overflow-x-auto border-b-2 border-stone-200" aria-label="Admin sections">
        {TABS.map(([to, label, Icon, id]) => (
          <NavLink key={id} to={to} end data-testid={`admin-tab-${id}`}
            className={({ isActive }) => cn("-mb-0.5 flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2 text-sm font-bold", isActive ? "border-emerald-600 text-emerald-700" : "border-transparent text-stone-500 hover:text-stone-800")}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<StoriesAdmin />} />
        <Route path="audio" element={<WordAudioAdmin />} />
      </Routes>
    </div>
  );
}
