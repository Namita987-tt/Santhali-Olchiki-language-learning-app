import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Handshake, ShoppingBasket, Users, Sun, Signpost, Smile, IdCard, School, ShoppingBag, Bus, MessagesSquare, CheckCircle2, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const ICONS = { meeting: Handshake, market: ShoppingBasket, family: Users, daily: Sun, directions: Signpost, friends: Smile,
  introduce: IdCard, school: School, shopping: ShoppingBag, travel: Bus };
const pill = (on) => cn("rounded-full border-2 px-4 py-1.5 text-sm font-bold transition-colors",
  on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-emerald-300");

function SceneCard({ c, i }) {
  const { t, tx } = useAuth();
  const Icon = ICONS[c.scenario] || MessagesSquare;
  return (
    <Link to={`/speak/${c.conversation_id}`} data-testid={`speak-scene-${c.conversation_id}`} style={{ animationDelay: `${i * 50}ms` }}
      className="anim-pop group flex items-center gap-4 rounded-3xl border-2 border-stone-200 bg-white p-4 shadow-[0_4px_0_0_#e7e5e4] transition-[transform,border-color] hover:-translate-y-0.5 hover:border-emerald-300">
      <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl", c.completed ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700")}>
        <Icon className="h-7 w-7" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-stone-900">{tx(c.title)}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
          {c.line_count} {t("lines", "লাইন")}
          {c.status === "needs_review" && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">{t("Being checked by fluent speakers", "দক্ষ ভাষাভাষীরা যাচাই করছেন")}</span>}
        </p>
      </div>
      {c.completed ? <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" data-testid={`speak-scene-done-${c.conversation_id}`} /> : <ChevronRight className="h-6 w-6 shrink-0 text-stone-300 transition-transform group-hover:translate-x-0.5" />}
    </Link>
  );
}

export default function SpeakJili() {
  const { t, user } = useAuth();
  const [course, setCourse] = useState((user.settings?.direction || "sat").startsWith("sat") ? "santhali" : "english");
  const [items, setItems] = useState(null);
  useEffect(() => {
    setItems(null);
    api.get("/conversations", { params: { course } }).then((r) => setItems(r.data)).catch((e) => { setItems([]); toast.error(formatApiError(e)); });
  }, [course]);
  const done = (items || []).filter((c) => c.completed).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-testid="speak-page">
      <header className="flex items-center gap-4 rounded-[2rem] border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-amber-50 p-5">
        <Character name="jili" mood="happy" size="md" />
        <div>
          <h1 className="font-display text-3xl font-bold text-stone-900 sm:text-4xl">{t("Speak with Jili", "জিলির সাথে কথা")}</h1>
          <p className="mt-1 text-sm text-stone-700 sm:text-base">{t("Pick an everyday scene. Jili talks, you choose what to say back.", "একটি রোজকার দৃশ্য বেছে নাও। জিলি কথা বলবে, তুমি উত্তর বেছে নেবে।")}</p>
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" data-testid="speak-course-toggle">
          <button className={pill(course === "santhali")} onClick={() => setCourse("santhali")} data-testid="speak-course-santhali">ᱥᱟᱱᱛᱟᱲᱤ · {t("Santhali", "সাঁওতালি")}</button>
          <button className={pill(course === "english")} onClick={() => setCourse("english")} data-testid="speak-course-english">English</button>
        </div>
        {items?.length > 0 && <span className="text-sm font-bold text-stone-500" data-testid="speak-progress">{done} / {items.length} {t("done", "শেষ")}</span>}
      </div>
      {!items ? <div className="grid gap-3 sm:grid-cols-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-3xl" />)}</div> : items.length === 0 ? (
        <p className="rounded-3xl border-2 border-dashed border-stone-200 p-8 text-center text-stone-500" data-testid="speak-empty">{t("No conversations here yet.", "এখানে এখনো কোনো কথোপকথন নেই।")}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2" data-testid="speak-scene-list">{items.map((c, i) => <SceneCard key={c.conversation_id} c={c} i={i} />)}</div>
      )}
    </div>
  );
}
