import { useEffect, useState } from "react";
import { Search, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { WordCard, WordDialog } from "@/components/WordCard";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const LIMIT = 24;
const pill = (on) => cn("shrink-0 rounded-full border-2 px-4 py-1.5 text-sm font-bold transition-colors",
  on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-emerald-300");

function useDebounced(v, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const id = setTimeout(() => setD(v), ms); return () => clearTimeout(id); }, [v, ms]);
  return d;
}

const matches = (w, q) => !q.trim() || [w.santali, w.roman, w.english, w.bengali].some((x) => (x || "").toLowerCase().includes(q.trim().toLowerCase()));

function PillRow({ options, value, onChange, testPrefix, className }) {
  return (
    <div className={cn("no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1", className)} data-testid={`${testPrefix}-row`}>
      {options.map(([k, label]) => (
        <button key={k || "all"} onClick={() => onChange(k)} className={pill(value === k)} data-testid={`${testPrefix}-${k || "all"}`}>{label}</button>
      ))}
    </div>
  );
}

function useWords({ tab, q, category, status }) {
  const [items, setItems] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const params = (p) => ({ q, category, status, page: p, limit: LIMIT });

  useEffect(() => {
    let live = true;
    setItems(null); setPage(1);
    const req = tab === "all"
      ? api.get("/vocabulary", { params: params(1) }).then((r) => live && (setItems(r.data.items), setTotal(r.data.total)))
      : api.get("/me/words", { params: { kind: tab === "saved" ? "favourites" : "recent" } }).then((r) => live && setItems(r.data));
    req.catch((e) => { if (live) { setItems([]); toast.error(formatApiError(e)); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, q, category, status]);

  const loadMore = async () => {
    setBusy(true);
    try {
      const { data } = await api.get("/vocabulary", { params: params(page + 1) });
      setItems((x) => [...x, ...data.items]); setPage(page + 1);
    } catch (e) { toast.error(formatApiError(e)); } finally { setBusy(false); }
  };
  const shown = items && tab !== "all"
    ? items.filter((w) => matches(w, q) && (!category || w.category === category) && (!status || w.status === status)) : items;
  return { items: shown, total: tab === "all" ? total : shown?.length || 0, hasMore: tab === "all" && items && items.length < total, loadMore, busy, setItems };
}

export default function Vocabulary() {
  const { t, tx, user } = useAuth();
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [head, setHead] = useState((user.settings?.direction || "sat").startsWith("sat") ? "santali" : "english");
  const [cats, setCats] = useState([]);
  const [favs, setFavs] = useState(new Set());
  const [open, setOpen] = useState(null);
  const { items, total, hasMore, loadMore, busy, setItems } = useWords({ tab, q: dq, category, status });

  useEffect(() => {
    api.get("/categories").then((r) => setCats(r.data)).catch(() => {});
    api.get("/me/favourite-ids").then((r) => setFavs(new Set(r.data))).catch(() => {});
  }, []);

  const toggleFav = async (w) => {
    try {
      const { data } = await api.post(`/me/favourites/${w.vocab_id}`);
      setFavs((s) => { const n = new Set(s); data.favourite ? n.add(w.vocab_id) : n.delete(w.vocab_id); return n; });
      if (tab === "saved" && !data.favourite) setItems((x) => x.filter((i) => i.vocab_id !== w.vocab_id));
      toast.success(data.favourite ? t("Saved to your words", "তোমার শব্দে সংরক্ষিত") : t("Removed from saved words", "সংরক্ষিত শব্দ থেকে সরানো হয়েছে"));
    } catch (e) { toast.error(formatApiError(e)); }
  };

  return (
    <div className="space-y-5" data-testid="vocabulary-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-olchiki text-lg text-orange-600">ᱟᱲᱟᱝ</p>
          <h1 className="font-display text-4xl font-extrabold text-stone-900 sm:text-5xl">{t("Word library", "শব্দ ভান্ডার")}</h1>
          <p className="mt-1 text-stone-600">{t("Every word in Ol Chiki, Roman spelling, English and Bengali.", "প্রতিটি শব্দ অল চিকি, রোমান বানান, ইংরেজি ও বাংলায়।")}</p>
        </div>
        <Character name="piku" mood="hint" size="sm" className="hidden sm:flex" />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search in any language — ᱡᱚᱦᱟᱨ, johar, hello, নমস্কার", "যেকোনো ভাষায় খোঁজো — ᱡᱚᱦᱟᱨ, johar, hello, নমস্কার")}
          className="h-14 rounded-2xl border-2 bg-white pl-12 pr-12 text-base" data-testid="vocab-search-input" />
        {q && <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Clear" data-testid="vocab-search-clear"><X className="h-4 w-4" /></button>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-2xl border-2 border-stone-200 bg-white p-1" data-testid="vocab-tabs">
          {[["all", t("All words", "সব শব্দ")], ["saved", t("Saved", "সংরক্ষিত")], ["learned", t("Learned", "শেখা")]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} data-testid={`vocab-tab-${k}`}
              className={cn("rounded-xl px-4 py-2 text-sm font-bold transition-colors", tab === k ? "bg-emerald-600 text-white" : "text-stone-600 hover:bg-stone-100")}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-stone-500">
          {t("Show first:", "প্রথমে দেখাও:")}
          <PillRow className="mx-0 px-0 pb-0" value={head} onChange={setHead} testPrefix="vocab-head"
            options={[["santali", "ᱚᱞ ᱪᱤᱠᱤ"], ["english", "English"], ["bengali", "বাংলা"]]} />
        </div>
      </div>

      <PillRow value={category} onChange={setCategory} testPrefix="vocab-cat"
        options={[["", t("All topics", "সব বিষয়")], ...cats.map((c) => [c.category_id, tx(c.name)])]} />
      <PillRow value={status} onChange={setStatus} testPrefix="vocab-status"
        options={[["", t("Any status", "যেকোনো অবস্থা")], ["verified", t("Verified", "যাচাইকৃত")], ["needs_review", t("Needs Review", "পর্যালোচনা বাকি")]]} />

      {items === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-44 rounded-3xl" />)}</div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-stone-300 bg-white p-8 text-center" data-testid="vocab-empty">
          <Character name="marang" mood="neutral" size="md" />
          <p className="font-display text-xl font-bold">
            {tab === "saved" ? t("No saved words yet. Tap the heart on any word to keep it here.", "এখনো কোনো সংরক্ষিত শব্দ নেই। যেকোনো শব্দের হার্টে চাপ দাও।")
              : tab === "learned" ? t("Finish a lesson and the words you learn will appear here.", "একটি পাঠ শেষ করলে শেখা শব্দগুলো এখানে দেখা যাবে।")
                : t("No words match your search.", "তোমার খোঁজের সাথে কোনো শব্দ মেলেনি।")}
          </p>
        </div>
      ) : (<>
        <p className="text-sm font-bold text-stone-500" data-testid="vocab-count">{total} {t("words", "শব্দ")}</p>
        <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => <WordCard key={w.vocab_id} word={w} headword={head} favourite={favs.has(w.vocab_id)} onToggleFav={toggleFav} onOpen={setOpen} />)}
        </div>
        {hasMore && (
          <div className="flex justify-center">
            <button onClick={loadMore} disabled={busy} data-testid="vocab-load-more"
              className="btn-3d flex items-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-6 py-3 font-bold text-stone-700 shadow-[0_4px_0_0_#d6d3d1]">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}{t("Show more words", "আরও শব্দ দেখাও")}
            </button>
          </div>
        )}
      </>)}
      <WordDialog word={open} onClose={() => setOpen(null)} />
    </div>
  );
}
