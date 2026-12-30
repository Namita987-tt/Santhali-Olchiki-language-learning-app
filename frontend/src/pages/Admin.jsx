import { ShieldCheck, Landmark } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { StoriesAdmin } from "@/components/admin/StoriesAdmin";

export default function Admin() {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-5xl space-y-6" data-testid="admin-page">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold text-stone-900 sm:text-4xl"><ShieldCheck className="h-8 w-8 text-emerald-600" /> Admin dashboard</h1>
          <p className="mt-1 text-sm text-stone-600" data-testid="admin-signed-in-as">Signed in as {user.email} with Google · only this account has admin access</p>
        </div>
      </header>
      <nav className="flex gap-2 border-b-2 border-stone-200" aria-label="Admin sections">
        <span className="-mb-0.5 flex items-center gap-1.5 border-b-2 border-emerald-600 px-3 pb-2 text-sm font-bold text-emerald-700" data-testid="admin-tab-stories"><Landmark className="h-4 w-4" /> Heritage stories</span>
      </nav>
      <StoriesAdmin />
    </div>
  );
}
