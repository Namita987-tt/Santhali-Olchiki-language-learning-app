import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { StoryCard } from "@/pages/Heritage";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const STORY_STATUS = { draft: ["Draft", "bg-stone-100 text-stone-700"], needs_review: ["Needs review", "bg-amber-100 text-amber-800"], published: ["Published", "bg-emerald-100 text-emerald-800"] };
const CATEGORIES = [["Festival", "festival"], ["History", "hool"], ["Community", "community"], ["Language", "language"]];
const input = "w-full rounded-xl border-2 border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500";
const lines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);

const toForm = (s) => ({
  title_en: s?.title?.en || "", title_bn: s?.title?.bn || "", summary_en: s?.summary?.en || "", summary_bn: s?.summary?.bn || "",
  body_en: s?.body?.en || "", body_bn: s?.body?.bn || "", category: s?.category || "Community", scene: s?.scene || "community",
  characters: (s?.characters || []).join(", "), glyph: s?.glyph || "", icon: s?.icon || "BookHeart", read_time: s?.read_time || 2,
  order: s?.order ?? 99, sources: (s?.sources || []).join("\n"), note: s?.note || "", status: s?.status || "draft",
  hasQuiz: !!s?.quiz, q_en: s?.quiz?.question?.en || "", q_bn: s?.quiz?.question?.bn || "", options: (s?.quiz?.options || []).join("\n"),
  answer: s?.quiz?.answer ?? 0, ex_en: s?.quiz?.explain?.en || "", ex_bn: s?.quiz?.explain?.bn || "",
});

const toBody = (f) => ({
  title_en: f.title_en, title_bn: f.title_bn, summary_en: f.summary_en, summary_bn: f.summary_bn, body_en: f.body_en, body_bn: f.body_bn,
  category: f.category, scene: f.scene, characters: f.characters.split(",").map((c) => c.trim()).filter(Boolean).slice(0, 3),
  glyph: f.glyph, icon: f.icon, read_time: Number(f.read_time) || 1, order: Number(f.order) || 0, sources: lines(f.sources), note: f.note, status: f.status,
  quiz: f.hasQuiz ? { question_en: f.q_en, question_bn: f.q_bn, options: lines(f.options), answer: Number(f.answer), explain_en: f.ex_en, explain_bn: f.ex_bn } : null,
});

const toPreview = (f) => {
  const b = toBody(f);
  return { article_id: "preview", category: b.category, scene: b.scene, characters: b.characters, colors: ["green", "gold", "blue"], glyph: b.glyph,
    icon: b.icon, title: { en: b.title_en || "Story title" }, summary: { en: b.summary_en }, body: { en: b.body_en || " " } };
};

function Field({ label, children, hint }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-bold uppercase tracking-wider text-stone-500">{label}</span>
      {children}
      {hint && <span className="block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

function Pair({ f, set, k, label, area, rows = 3, required }) {
  const El = area ? "textarea" : "input";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={`${label} · English${required ? " *" : ""}`}><El rows={rows} value={f[`${k}_en`]} onChange={set(`${k}_en`)} className={input} data-testid={`story-form-${k}-en`} /></Field>
      <Field label={`${label} · বাংলা`}><El rows={rows} value={f[`${k}_bn`]} onChange={set(`${k}_bn`)} className={`${input} font-bengali`} data-testid={`story-form-${k}-bn`} /></Field>
    </div>
  );
}

function QuizFields({ f, set }) {
  const opts = lines(f.options);
  return (
    <div className="space-y-3 rounded-2xl border-2 border-dashed border-stone-200 p-4" data-testid="story-form-quiz">
      <Field label="Question · English *"><input value={f.q_en} onChange={set("q_en")} className={input} data-testid="story-form-quiz-question-en" /></Field>
      <Field label="Question · বাংলা"><input value={f.q_bn} onChange={set("q_bn")} className={`${input} font-bengali`} data-testid="story-form-quiz-question-bn" /></Field>
      <Field label="Answer options *" hint="One option per line, 2 to 4 options."><textarea rows={3} value={f.options} onChange={set("options")} className={input} data-testid="story-form-quiz-options" /></Field>
      <Field label="Correct option">
        <select value={f.answer} onChange={set("answer")} className={input} data-testid="story-form-quiz-answer">
          {(opts.length ? opts : ["Option 1"]).map((o, i) => <option key={i} value={i}>{o}</option>)}
        </select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Message when correct · English"><input value={f.ex_en} onChange={set("ex_en")} className={input} data-testid="story-form-quiz-explain-en" /></Field>
        <Field label="Message when correct · বাংলা"><input value={f.ex_bn} onChange={set("ex_bn")} className={`${input} font-bengali`} data-testid="story-form-quiz-explain-bn" /></Field>
      </div>
    </div>
  );
}

function Details({ f, set, setCategory }) {
  return (<>
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Category">
        <select value={f.category} onChange={setCategory} className={input} data-testid="story-form-category">
          {CATEGORIES.map(([c]) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Read time (minutes)"><input type="number" min={1} max={60} value={f.read_time} onChange={set("read_time")} className={input} data-testid="story-form-read-time" /></Field>
      <Field label="Order"><input type="number" min={0} max={999} value={f.order} onChange={set("order")} className={input} data-testid="story-form-order" /></Field>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Illustrated characters" hint="Up to 3 names, separated by commas. Leave empty to show the Ol Chiki text instead.">
        <input value={f.characters} onChange={set("characters")} className={input} data-testid="story-form-characters" />
      </Field>
      <Field label="Ol Chiki text for the picture" hint="Shown when there are no characters."><input value={f.glyph} onChange={set("glyph")} className={`${input} font-olchiki text-lg`} data-testid="story-form-glyph" /></Field>
    </div>
    <Field label="Sources" hint="One per line, e.g. a book, an elder's name (with permission), or a website."><textarea rows={2} value={f.sources} onChange={set("sources")} className={input} data-testid="story-form-sources" /></Field>
    <Field label="Note shown under the story"><input value={f.note} onChange={set("note")} className={input} data-testid="story-form-note" /></Field>
  </>);
}

function BengaliChecklist({ f }) {
  const items = [["Title", f.title_bn], ["Summary", f.summary_bn], ["Story text", f.body_bn], ...(f.hasQuiz ? [["Quiz question", f.q_bn]] : [])];
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-stone-600" data-testid="story-form-bengali-checklist">
      <span className="font-bengali font-bold text-stone-800">বাংলা version:</span>
      {items.map(([l, v]) => <span key={l} className={cn("rounded-full px-2 py-0.5", v.trim() ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500")}>{v.trim() ? "✓" : "○"} {l}</span>)}
      <span className="text-stone-400">Bengali readers see English until the title and story text are filled in.</span>
    </p>
  );
}

export function StoryForm({ story, open, onClose, onSaved }) {
  const [f, setF] = useState(() => toForm(story));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const setCategory = (e) => setF((p) => ({ ...p, category: e.target.value, scene: CATEGORIES.find(([c]) => c === e.target.value)[1] }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = story ? await api.put(`/admin/heritage/${story.article_id}`, toBody(f)) : await api.post("/admin/heritage", toBody(f));
      toast.success(story ? "Story updated" : "Story created");
      onSaved(data);
    } catch (err) {
      toast.error(formatApiError(err));
    }
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-20px)] max-w-5xl overflow-y-auto rounded-3xl p-0" data-testid="story-form-dialog">
        <form onSubmit={save} className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <div>
              <DialogTitle className="font-display text-2xl font-bold text-stone-900">{story ? "Edit story" : "New story"}</DialogTitle>
              <DialogDescription className="text-sm text-stone-600">Only stories marked “Published” appear in the heritage section. English is on the left, Bengali on the right.</DialogDescription>
            </div>
            <BengaliChecklist f={f} />
            <Pair f={f} set={set} k="title" label="Title" required />
            <Pair f={f} set={set} k="summary" label="Short summary" area rows={2} />
            <Pair f={f} set={set} k="body" label="Story text" area rows={8} required />
            <Details f={f} set={set} setCategory={setCategory} />
            <label className="flex items-center gap-2 text-sm font-bold text-stone-700">
              <input type="checkbox" checked={f.hasQuiz} onChange={set("hasQuiz")} className="h-4 w-4 accent-emerald-600" data-testid="story-form-quiz-toggle" /> Add a quick quiz question
            </label>
            {f.hasQuiz && <QuizFields f={f} set={set} />}
          </div>
          <aside className="space-y-4 lg:sticky lg:top-0 lg:self-start">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500"><Sparkles className="h-3.5 w-3.5" /> Preview</p>
            <div className="pointer-events-none" data-testid="story-form-preview"><StoryCard a={toPreview(f)} onOpen={() => {}} /></div>
            <Field label="Status">
              <select value={f.status} onChange={set("status")} className={input} data-testid="story-form-status">
                {Object.entries(STORY_STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </Field>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="flex-1 rounded-2xl border-2 border-stone-200 px-4 py-3 font-bold text-stone-700 hover:bg-stone-50" data-testid="story-form-cancel">Cancel</button>
              <button type="submit" disabled={busy} className="btn-3d flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-bold text-white shadow-[0_4px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-60" data-testid="story-form-save">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </button>
            </div>
          </aside>
        </form>
      </DialogContent>
    </Dialog>
  );
}
