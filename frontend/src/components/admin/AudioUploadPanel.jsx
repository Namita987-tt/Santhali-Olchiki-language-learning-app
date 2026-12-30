import { useState } from "react";
import { Mic, Square, Upload, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useRecorder } from "@/hooks/useRecorder";
import { cn } from "@/lib/utils";

export const REGIONS = ["Standard", "Jharkhand", "West Bengal", "Odisha", "Assam", "Bihar", "Bangladesh", "Nepal"];
export const fieldCls = "w-full rounded-xl border-2 border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500";
const tab = (on) => cn("flex-1 rounded-xl px-3 py-2 text-sm font-bold", on ? "bg-white text-stone-900 shadow" : "text-stone-500");

function Source({ r, mode, setMode, file, setFile, id }) {
  const preview = mode === "record" ? r.url : file && URL.createObjectURL(file);
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-2xl bg-stone-100 p-1">
        <button type="button" className={tab(mode === "record")} onClick={() => setMode("record")} data-testid={`${id}-mode-record`}>Record now</button>
        <button type="button" className={tab(mode === "file")} onClick={() => setMode("file")} data-testid={`${id}-mode-file`}>Choose a file</button>
      </div>
      {mode === "record" ? (
        <div className="flex flex-wrap items-center gap-3">
          {r.state === "recording" ? (
            <button type="button" onClick={r.stop} className="flex items-center gap-2 rounded-2xl bg-rose-500 px-4 py-2.5 font-bold text-white" data-testid={`${id}-stop`}><Square className="h-4 w-4 fill-white" /> Stop · {r.seconds}s</button>
          ) : (
            <button type="button" onClick={() => { r.clear(); r.start(); }} disabled={!r.supported} className="flex items-center gap-2 rounded-2xl bg-orange-500 px-4 py-2.5 font-bold text-white disabled:opacity-50" data-testid={`${id}-record`}><Mic className="h-4 w-4" /> {r.url ? "Record again" : "Start recording"}</button>
          )}
          {r.state === "denied" && <span className="text-sm text-rose-600">Microphone is blocked in the browser settings.</span>}
          {!r.supported && <span className="text-sm text-stone-500">Recording is not supported in this browser. Choose a file instead.</span>}
        </div>
      ) : (
        <input type="file" accept="audio/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm" data-testid={`${id}-file`} />
      )}
      {preview && <audio src={preview} controls className="w-full" data-testid={`${id}-preview`} />}
    </div>
  );
}

export function UploadPanel({ word, lang, rec, onDone, onCancel }) {
  const id = rec ? `audio-replace-${rec.audio_id}` : `audio-add-${word.vocab_id}`;
  const r = useRecorder(20);
  const [mode, setMode] = useState("record");
  const [file, setFile] = useState(null);
  const [region, setRegion] = useState("");
  const [speaker, setSpeaker] = useState("");
  const [native, setNative] = useState(false);
  const [verify, setVerify] = useState(false);
  const [busy, setBusy] = useState(false);
  const audio = mode === "record" ? r.blob && new File([r.blob], `recording.${(r.blob.type.split("/")[1] || "webm").split(";")[0]}`, { type: r.blob.type }) : file;

  const submit = async () => {
    if (!audio) return toast.error("Record or choose an audio file first");
    if (!native) return toast.error("Please confirm this is a real fluent speaker");
    const fd = new FormData();
    fd.append("file", audio);
    fd.append("native_confirmed", "true");
    fd.append("verify", String(verify));
    if (!rec) { fd.append("lang", lang); fd.append("region", region); fd.append("speaker", speaker); }
    setBusy(true);
    try {
      await api.post(rec ? `/admin/audio/${rec.audio_id}/replace` : `/admin/vocabulary/${word.vocab_id}/audio`, fd);
      toast.success(rec ? "Recording replaced" : "Recording added");
      onDone();
    } catch (e) {
      toast.error(formatApiError(e));
    }
    setBusy(false);
  };

  return (
    <div className="space-y-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4" data-testid={id}>
      <div className="flex items-center justify-between">
        <p className="font-bold text-stone-900">{rec ? "Replace this recording" : "Add a recording"}</p>
        <button type="button" onClick={onCancel} aria-label="Close" className="rounded-full p-1 text-stone-500 hover:bg-stone-100" data-testid={`${id}-cancel`}><X className="h-4 w-4" /></button>
      </div>
      <Source r={r} mode={mode} setMode={setMode} file={file} setFile={setFile} id={id} />
      {!rec && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-wider text-stone-500">Region (optional)</span>
            <input list="audio-regions" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="e.g. Jharkhand" className={fieldCls} data-testid={`${id}-region`} />
          </label>
          <label className="space-y-1"><span className="text-xs font-bold uppercase tracking-wider text-stone-500">Speaker name (optional)</span>
            <input value={speaker} onChange={(e) => setSpeaker(e.target.value)} placeholder="Shown to learners" className={fieldCls} data-testid={`${id}-speaker`} />
          </label>
          <datalist id="audio-regions">{REGIONS.map((x) => <option key={x} value={x} />)}</datalist>
        </div>
      )}
      <label className="flex items-start gap-2 text-sm text-stone-800">
        <input type="checkbox" checked={native} onChange={(e) => setNative(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" data-testid={`${id}-native-confirm`} />
        This is a real recording of a fluent native speaker, not AI or a computer voice.
      </label>
      <label className="flex items-start gap-2 text-sm text-stone-800">
        <input type="checkbox" checked={verify} onChange={(e) => setVerify(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" data-testid={`${id}-verify-now`} />
        I have listened and it matches the word exactly. Verify now so learners hear it.
      </label>
      <button type="button" onClick={submit} disabled={busy || r.state === "recording"} className="btn-3d flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 font-bold text-white shadow-[0_4px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-60" data-testid={`${id}-submit`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {rec ? "Upload replacement" : "Upload recording"}
      </button>
    </div>
  );
}
