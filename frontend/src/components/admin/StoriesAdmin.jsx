import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { StoryForm, STORY_STATUS } from "./StoryForm";
import { cn } from "@/lib/utils";

const FILTERS = [["all", "All"], ["draft", "Draft"], ["needs_review", "Needs review"], ["published", "Published"], ["no_bn", "Missing Bengali"]];
const noBengali = (s) => !(s.title?.bn && s.body?.bn);
const matches = (s, k) => k === "all" || (k === "no_bn" ? noBengali(s) : (s.status || "draft") === k);

function DeleteStory({ story, onDone }) {
  const remove = async () => {
    try {
      await api.delete(`/admin/heritage/${story.article_id}`);
      toast.success("Story removed");
      onDone();
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button aria-label="Delete story" className="rounded-xl p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600" data-testid={`admin-story-delete-${story.article_id}`}><Trash2 className="h-4 w-4" /></button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Remove “{story.title?.en}”?</AlertDialogTitle>
          <AlertDialogDescription>It disappears from the heritage section and from this list.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="admin-story-delete-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={remove} className="bg-rose-600 hover:bg-rose-700" data-testid="admin-story-delete-confirm">Remove</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function StoryRow({ s, onEdit, onChanged }) {
  const setStatus = async (e) => {
    try {
      await api.patch(`/admin/heritage/${s.article_id}/status`, { status: e.target.value });
      toast.success(`Marked as ${STORY_STATUS[e.target.value][0].toLowerCase()}`);
      onChanged();
    } catch (err) {
      toast.error(formatApiError(err));
    }
  };
  const [label, color] = STORY_STATUS[s.status] || STORY_STATUS.draft;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-stone-200 bg-white p-4" data-testid={`admin-story-${s.article_id}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-stone-900">{s.title?.en}</p>
        <p className="text-xs text-stone-500">{s.category} · {s.read_time || 1} min · order {s.order}{noBengali(s) ? " · no Bengali yet" : " · Bengali ✓"}{s.quiz ? " · quiz" : ""}</p>
      </div>
      <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", color)} data-testid={`admin-story-status-${s.article_id}`}>{label}</span>
      <select value={s.status || "draft"} onChange={setStatus} aria-label="Change status" className="rounded-xl border-2 border-stone-200 px-2 py-1.5 text-sm" data-testid={`admin-story-status-select-${s.article_id}`}>
        {Object.entries(STORY_STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <button onClick={() => onEdit(s)} aria-label="Edit story" className="rounded-xl p-2 text-stone-500 hover:bg-emerald-50 hover:text-emerald-700" data-testid={`admin-story-edit-${s.article_id}`}><Pencil className="h-4 w-4" /></button>
      <DeleteStory story={s} onDone={onChanged} />
    </li>
  );
}

export function StoriesAdmin() {
  const [stories, setStories] = useState(null);
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => api.get("/admin/heritage").then((r) => setStories(r.data)).catch((e) => toast.error(formatApiError(e))), []);
  useEffect(() => { load(); }, [load]);
  const shown = (stories || []).filter((s) => matches(s, filter));

  return (
    <section className="space-y-4" data-testid="admin-stories">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-900">Heritage stories</h2>
          <p className="text-sm text-stone-600">Write, edit and publish the stories in “Our Language, Our Heritage”.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/heritage" className="flex items-center gap-1.5 rounded-2xl border-2 border-stone-200 px-4 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50" data-testid="admin-stories-view-live"><ExternalLink className="h-4 w-4" /> View section</Link>
          <button onClick={() => setEditing("new")} className="btn-3d flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_0_#065f46] hover:bg-emerald-700" data-testid="admin-story-new-button"><Plus className="h-4 w-4" /> New story</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} data-testid={`admin-stories-filter-${k}`}
            className={cn("rounded-full border-2 px-3.5 py-1.5 text-sm font-bold", filter === k ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-600")}>
            {l} <span className="opacity-60">{(stories || []).filter((s) => matches(s, k)).length}</span>
          </button>
        ))}
      </div>
      {!stories ? <Skeleton className="h-64 rounded-2xl" /> : shown.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-stone-200 p-6 text-center text-sm text-stone-500" data-testid="admin-stories-empty">No stories here yet.</p>
      ) : (
        <ul className="space-y-2">{shown.map((s) => <StoryRow key={s.article_id} s={s} onEdit={setEditing} onChanged={load} />)}</ul>
      )}
      {editing && (
        <StoryForm key={editing === "new" ? "new" : editing.article_id} story={editing === "new" ? null : editing} open
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </section>
  );
}
