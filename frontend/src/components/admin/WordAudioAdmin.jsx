import { useCallback, useEffect, useState } from "react";
import { Search, Plus, Check, Ban, RefreshCw, Pencil, Trash2, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { api, fileUrl, formatApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { UploadPanel, fieldCls, REGIONS } from "./AudioUploadPanel";
import { cn } from "@/lib/utils";

const LANGS = [["sat", "Santhali"], ["en", "English"], ["bn", "Bengali"]];
const SHOW = [["all", "All words"], ["missing", "No verified audio"], ["pending", "Waiting for review"], ["verified", "Verified"]];
const REC_STATUS = { pending: ["Waiting for review", "bg-amber-100 text-amber-800"], verified: ["Verified", "bg-emerald-100 text-emerald-800"], rejected: ["Rejected", "bg-rose-100 text-rose-700"] };
const pill = (on) => cn("rounded-full border-2 px-3.5 py-1.5 text-sm font-bold", on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-600");
const iconBtn = "flex items-center gap-1 rounded-xl border-2 border-stone-200 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50";

function WordText({ w, lang }) {
  const main = { sat: w.santali, en: w.english, bn: w.bengali }[lang];
  return (
    <div className="min-w-0">
      <p className={cn("font-bold text-emerald-900", lang === "sat" ? "font-olchiki text-3xl" : lang === "bn" ? "font-bengali text-2xl" : "text-2xl")}>{main}</p>
      <p className="text-sm text-stone-600">
        {lang === "sat" ? <>Linked to <span className="font-olchiki">{w.santali}</span> · <i className="font-semibold text-orange-700">{w.roman || "no Roman spelling yet"}</i> · {w.english}</>
          : <>{w.santali && <span className="font-olchiki">{w.santali} · </span>}{lang === "en" ? w.bengali : w.english}</>}
      </p>
    </div>
  );
}

function DeleteRec({ rec, onChanged }) {
  const remove = async () => {
    try { await api.delete(`/admin/audio/${rec.audio_id}`); toast.success("Recording deleted"); onChanged(); } catch (e) { toast.error(formatApiError(e)); }
  };
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><button className={cn(iconBtn, "text-rose-600")} data-testid={`audio-rec-delete-${rec.audio_id}`}><Trash2 className="h-3.5 w-3.5" /> Delete</button></AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this recording?</AlertDialogTitle>
          <AlertDialogDescription>Learners will no longer hear it.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="audio-rec-delete-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={remove} className="bg-rose-600 hover:bg-rose-700" data-testid="audio-rec-delete-confirm">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function EditDetails({ rec, onDone }) {
  const [region, setRegion] = useState(rec.region || "");
  const [speaker, setSpeaker] = useState(rec.speaker || "");
  const save = async () => {
    try { await api.patch(`/admin/audio/${rec.audio_id}`, { region, speaker }); toast.success("Details saved"); onDone(); } catch (e) { toast.error(formatApiError(e)); }
  };
  return (
    <div className="flex flex-wrap items-end gap-2" data-testid={`audio-rec-edit-${rec.audio_id}`}>
      <input list="audio-regions-edit" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Region" className={cn(fieldCls, "w-40")} data-testid={`audio-rec-edit-region-${rec.audio_id}`} />
      <input value={speaker} onChange={(e) => setSpeaker(e.target.value)} placeholder="Speaker" className={cn(fieldCls, "w-40")} data-testid={`audio-rec-edit-speaker-${rec.audio_id}`} />
      <datalist id="audio-regions-edit">{REGIONS.map((x) => <option key={x} value={x} />)}</datalist>
      <button onClick={save} className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white" data-testid={`audio-rec-edit-save-${rec.audio_id}`}>Save</button>
    </div>
  );
}

function RecordingItem({ rec, word, lang, onChanged }) {
  const [panel, setPanel] = useState(null);
  const [label, color] = REC_STATUS[rec.status] || REC_STATUS.pending;
  const setStatus = async (status) => {
    try { await api.patch(`/admin/audio/${rec.audio_id}`, { status }); toast.success(status === "verified" ? "Verified. Learners can now hear it" : "Recording rejected"); onChanged(); }
    catch (e) { toast.error(formatApiError(e)); }
  };
  const done = () => { setPanel(null); onChanged(); };
  return (
    <li className="space-y-3 rounded-2xl border-2 border-stone-200 bg-white p-3" data-testid={`audio-rec-${rec.audio_id}`}>
      <div className="flex flex-wrap items-center gap-3">
        <audio src={fileUrl(rec.file_id)} controls preload="none" className="h-10 min-w-0 flex-1" data-testid={`audio-rec-player-${rec.audio_id}`} />
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", color)} data-testid={`audio-rec-status-${rec.audio_id}`}>{label}</span>
      </div>
      <p className="text-xs text-stone-500">
        Native speaker{rec.speaker && ` · ${rec.speaker}`}{rec.region && ` · ${rec.region}`} · uploaded by {rec.uploaded_by || "admin"}{rec.verified_by && ` · verified by ${rec.verified_by}`}
      </p>
      {rec.note && <p className="flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {rec.note}</p>}
      <div className="flex flex-wrap gap-2">
        {rec.status !== "verified" && <button onClick={() => setStatus("verified")} className={cn(iconBtn, "border-emerald-300 text-emerald-700")} data-testid={`audio-rec-verify-${rec.audio_id}`}><Check className="h-3.5 w-3.5" /> Verify</button>}
        {rec.status !== "rejected" && <button onClick={() => setStatus("rejected")} className={iconBtn} data-testid={`audio-rec-reject-${rec.audio_id}`}><Ban className="h-3.5 w-3.5" /> Reject</button>}
        <button onClick={() => setPanel(panel === "replace" ? null : "replace")} className={iconBtn} data-testid={`audio-rec-replace-${rec.audio_id}`}><RefreshCw className="h-3.5 w-3.5" /> Replace</button>
        <button onClick={() => setPanel(panel === "edit" ? null : "edit")} className={iconBtn} data-testid={`audio-rec-details-${rec.audio_id}`}><Pencil className="h-3.5 w-3.5" /> Region / speaker</button>
        <DeleteRec rec={rec} onChanged={onChanged} />
      </div>
      {panel === "replace" && <UploadPanel word={word} lang={lang} rec={rec} onDone={done} onCancel={() => setPanel(null)} />}
      {panel === "edit" && <EditDetails rec={rec} onDone={done} />}
    </li>
  );
}

function WordAudioRow({ item, lang, onChanged }) {
  const [adding, setAdding] = useState(false);
  const { word, recordings } = item;
  const verified = recordings.filter((r) => r.status === "verified").length;
  return (
    <li className="space-y-3 rounded-3xl border-2 border-stone-200 bg-stone-50/60 p-4" data-testid={`audio-word-${word.vocab_id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <WordText w={word} lang={lang} />
        <div className="flex items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", verified ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600")} data-testid={`audio-word-count-${word.vocab_id}`}>
            {verified ? `${verified} verified` : "No verified audio"}
          </span>
          <button onClick={() => setAdding((a) => !a)} className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700" data-testid={`audio-word-add-${word.vocab_id}`}><Plus className="h-4 w-4" /> Add recording</button>
        </div>
      </div>
      {adding && <UploadPanel word={word} lang={lang} onDone={() => { setAdding(false); onChanged(); }} onCancel={() => setAdding(false)} />}
      {recordings.length > 0 && <ul className="space-y-2">{recordings.map((r) => <RecordingItem key={r.audio_id} rec={r} word={word} lang={lang} onChanged={onChanged} />)}</ul>}
    </li>
  );
}

function useDebounced(v, ms = 350) {
  const [d, setD] = useState(v);
  useEffect(() => { const id = setTimeout(() => setD(v), ms); return () => clearTimeout(id); }, [v, ms]);
  return d;
}

export function WordAudioAdmin() {
  const [lang, setLang] = useState("sat");
  const [show, setShow] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const dq = useDebounced(q);
  const load = useCallback(() => api.get("/admin/audio", { params: { lang, show, q: dq, page, limit: 15 } })
    .then((r) => setData(r.data)).catch((e) => toast.error(formatApiError(e))), [lang, show, dq, page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [lang, show, dq]);
  const pages = data ? Math.max(1, Math.ceil(data.total / 15)) : 1;

  return (
    <section className="space-y-4" data-testid="admin-word-audio">
      <div>
        <h2 className="font-display text-xl font-bold text-stone-900">Word audio</h2>
        <p className="text-sm text-stone-600">Upload, replace and verify native-speaker recordings. Learners only hear recordings you have verified. Santhali words without one show “Santhali audio coming soon”.</p>
      </div>
      <div className="flex flex-wrap gap-2">{LANGS.map(([k, l]) => <button key={k} onClick={() => setLang(k)} className={pill(lang === k)} data-testid={`audio-lang-${k}`}>{l}</button>)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a word" className={cn(fieldCls, "pl-9")} data-testid="audio-search-input" />
        </label>
        {SHOW.map(([k, l]) => <button key={k} onClick={() => setShow(k)} className={pill(show === k)} data-testid={`audio-show-${k}`}>{l}</button>)}
      </div>
      {data && (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900" data-testid="audio-summary">
          {data.summary.verified} of {data.summary.words} {LANGS.find((x) => x[0] === lang)[1]} words have a verified recording · {data.summary.pending} waiting for review
        </p>
      )}
      {!data ? <Skeleton className="h-72 rounded-3xl" /> : data.items.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-stone-200 p-6 text-center text-sm text-stone-500" data-testid="audio-empty">No words match.</p>
      ) : (
        <ul className="space-y-3">{data.items.map((it) => <WordAudioRow key={it.word.vocab_id} item={it} lang={lang} onChanged={load} />)}</ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1} className={cn(iconBtn, "disabled:opacity-40")} data-testid="audio-prev-page"><ChevronLeft className="h-4 w-4" /> Previous</button>
          <span className="text-sm font-bold text-stone-600" data-testid="audio-page">Page {page} of {pages}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page >= pages} className={cn(iconBtn, "disabled:opacity-40")} data-testid="audio-next-page">Next <ChevronRight className="h-4 w-4" /></button>
        </div>
      )}
    </section>
  );
}
