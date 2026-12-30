import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Mic, Square, RotateCcw, Save, ShieldCheck, ChevronLeft, ChevronRight, Trash2, Smartphone, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { localRecs } from "@/lib/localRecordings";
import { useRecorder } from "@/hooks/useRecorder";
import { useAuth } from "@/context/AuthContext";
import { Character } from "@/components/Character";
import { AudioButton } from "@/components/AudioButton";
import { satAudio, enAudio } from "@/components/WordCard";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

const pill = (on) => cn("shrink-0 rounded-full border-2 px-4 py-1.5 text-sm font-bold transition-colors",
  on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-emerald-300");
const field = (lang) => (lang === "sat" ? "santali" : "english");

function useWords(lang, topic) {
  const [words, setWords] = useState(null);
  useEffect(() => {
    let live = true;
    setWords(null);
    const req = topic === "mine"
      ? api.get("/me/words", { params: { kind: "recent" } }).then((r) => r.data)
      : api.get("/vocabulary", { params: { category: topic, course: lang === "sat" ? "santhali" : "", limit: 30 } }).then((r) => r.data.items);
    req.then((list) => live && setWords(list.filter((w) => w[field(lang)]).slice(0, 30)))
      .catch((e) => { if (live) { setWords([]); toast.error(formatApiError(e)); } });
    return () => { live = false; };
  }, [lang, topic]);
  return words;
}

function Step({ n, title, children }) {
  return (
    <div className="rounded-3xl border-2 border-stone-200 bg-white p-4 shadow-[0_4px_0_0_#e7e5e4]">
      <p className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-stone-500">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">{n}</span>{title}
      </p>
      {children}
    </div>
  );
}

function ConsentCard() {
  const { t, updateSettings } = useAuth();
  const [busy, setBusy] = useState(false);
  const allow = async () => {
    setBusy(true);
    try { await updateSettings({ recording_consent: true }); } catch (e) { toast.error(formatApiError(e)); }
    setBusy(false);
  };
  return (
    <div className="space-y-3" data-testid="speaking-consent-card">
      <p className="flex items-start gap-2 text-sm text-stone-700">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        {t("Your recordings are saved only on this phone. They are never uploaded or shared.", "তোমার রেকর্ডিং শুধু এই ফোনেই থাকবে। কখনো আপলোড বা শেয়ার করা হবে না।")}
      </p>
      <button onClick={allow} disabled={busy} data-testid="speaking-consent-allow-button"
        className="btn-3d flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-bold text-white shadow-[0_4px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-60">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />} {t("Allow recording on this phone", "এই ফোনে রেকর্ডিং চালু করো")}
      </button>
    </div>
  );
}

function RecorderPanel({ word, lang, onSaved }) {
  const { t, user } = useAuth();
  const r = useRecorder(15);
  const [saving, setSaving] = useState(false);
  const { clear } = r;
  useEffect(() => { clear(); }, [word.vocab_id, clear]);

  const save = async () => {
    setSaving(true);
    const label = word[field(lang)];
    try {
      await localRecs.add({ id: crypto.randomUUID(), userId: user.user_id, vocab_id: word.vocab_id, lang, label,
        roman: lang === "sat" ? word.roman : "", blob: r.blob, created: Date.now() });
      toast.success(t("Saved on this phone", "এই ফোনে সংরক্ষিত"));
      api.post("/me/speaking-practice", { label }).then(({ data }) => !data.capped && data.xp_gained && toast.success(`+${data.xp_gained} XP`)).catch(() => {});
      r.clear();
      onSaved();
    } catch {
      toast.error(t("Could not save on this phone", "এই ফোনে সংরক্ষণ করা গেল না"));
    }
    setSaving(false);
  };

  if (r.state === "unsupported") return <p className="text-sm text-stone-600" data-testid="speaking-unsupported">{t("Recording is not supported in this browser.", "এই ব্রাউজারে রেকর্ডিং সমর্থিত নয়।")}</p>;
  if (r.state === "denied") return <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-800" data-testid="speaking-mic-denied">{t("Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again.", "মাইক্রোফোন বন্ধ আছে। ব্রাউজারের সেটিংসে এই সাইটের জন্য মাইক্রোফোন চালু করে আবার চেষ্টা করো।")}</p>;
  if (r.url) {
    return (
      <div className="space-y-3" data-testid="speaking-review">
        <p className="text-sm font-bold text-stone-600">{t("Your try", "তোমার চেষ্টা")}</p>
        <audio src={r.url} controls className="w-full" data-testid="speaking-my-audio" />
        <div className="grid grid-cols-2 gap-2">
          <button onClick={r.clear} data-testid="speaking-retry-button" className="btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 border-stone-300 bg-white px-4 py-3 font-bold text-stone-700 hover:bg-stone-50">
            <RotateCcw className="h-4 w-4" /> {t("Record again", "আবার রেকর্ড")}
          </button>
          <button onClick={save} disabled={saving} data-testid="speaking-save-button" className="btn-3d flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 font-bold text-white shadow-[0_4px_0_0_#065f46] hover:bg-emerald-700 disabled:opacity-60">
            <Save className="h-4 w-4" /> {t("Save on phone", "ফোনে রাখো")}
          </button>
        </div>
      </div>
    );
  }
  const recording = r.state === "recording";
  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <button onClick={recording ? r.stop : r.start} disabled={r.state === "requesting"} data-testid={recording ? "speaking-stop-button" : "speaking-record-button"}
        aria-label={recording ? t("Stop recording", "রেকর্ডিং থামাও") : t("Start recording", "রেকর্ডিং শুরু করো")}
        className={cn("btn-3d flex h-20 w-20 items-center justify-center rounded-full text-white", recording ? "animate-pulse bg-rose-500 shadow-[0_5px_0_0_#9f1239]" : "bg-orange-500 shadow-[0_5px_0_0_#c2410c] hover:bg-orange-600")}>
        {recording ? <Square className="h-8 w-8 fill-white" /> : <Mic className="h-9 w-9" />}
      </button>
      <p className="text-sm font-semibold text-stone-600" data-testid="speaking-record-hint">
        {recording ? `${t("Recording", "রেকর্ড হচ্ছে")} · ${r.seconds}s` : t("Tap to record yourself", "নিজের কণ্ঠ রেকর্ড করতে চাপো")}
      </p>
    </div>
  );
}

function PracticeCard({ word, lang, onSaved }) {
  const { t, user } = useAuth();
  const isSat = lang === "sat";
  const model = isSat ? satAudio(word) : enAudio(word);
  const hasNative = (model?.variants || []).length > 0;
  return (
    <div className="space-y-4" data-testid="speaking-practice-card">
      <div className="anim-pop flex flex-col items-center gap-1 rounded-[2rem] border-2 border-emerald-200 bg-white p-6 text-center shadow-[0_6px_0_0_#bbf7d0]">
        {word.picture && <span className="text-5xl" aria-hidden>{word.picture}</span>}
        <span className={cn("font-bold text-emerald-900", isSat ? "font-olchiki text-5xl" : "text-4xl")} data-testid="speaking-word">{word[field(lang)]}</span>
        {isSat && word.roman && <span className="text-lg font-bold italic text-orange-700" data-testid="speaking-roman">{word.roman}</span>}
        <span className="text-base font-semibold text-stone-700">{isSat ? word.english : ""} <span className="font-bengali">{word.bengali}</span></span>
        {word.pronunciation_note && <p className="mt-2 rounded-2xl bg-sky-50 px-3 py-2 text-sm text-sky-900">{word.pronunciation_note}</p>}
      </div>
      <Step n={1} title={t("Listen", "শোনো")}>
        <AudioButton spec={model} size="md" testId="speaking-model-audio" />
        {isSat && !hasNative && (
          <p className="mt-2 text-sm text-stone-600" data-testid="speaking-no-native-note">
            {t("A fluent speaker has not recorded this word yet. Read the Roman spelling and pronunciation note, and ask an elder to say it for you.",
              "একজন দক্ষ ভাষাভাষী এখনো এই শব্দটি রেকর্ড করেননি। রোমান বানান ও উচ্চারণ টীকা পড়ো, আর কোনো বড়দের বলতে বলো।")}
          </p>
        )}
      </Step>
      <Step n={2} title={t("Say it and record", "বলো ও রেকর্ড করো")}>
        {user.settings?.recording_consent ? <RecorderPanel word={word} lang={lang} onSaved={onSaved} /> : <ConsentCard />}
      </Step>
    </div>
  );
}

function LocalClip({ blob, testId }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <audio src={url} controls className="h-10 w-full min-w-0" data-testid={testId} />;
}

function MyRecordings({ recs, onChange }) {
  const { t, user } = useAuth();
  const remove = async (id) => { await localRecs.remove(id); onChange(); };
  const clearAll = async () => { await localRecs.clearUser(user.user_id); onChange(); toast.success(t("Recordings deleted from this phone", "রেকর্ডিং এই ফোন থেকে মুছে ফেলা হয়েছে")); };
  return (
    <section className="space-y-3" data-testid="speaking-my-recordings">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-stone-900"><Smartphone className="h-5 w-5 text-emerald-600" /> {t("My recordings on this phone", "এই ফোনে আমার রেকর্ডিং")}</h2>
        {recs.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild><button className="text-sm font-bold text-rose-600" data-testid="speaking-clear-all-button">{t("Delete all", "সব মুছো")}</button></AlertDialogTrigger>
            <AlertDialogContent className="rounded-3xl">
              <AlertDialogHeader>
                <AlertDialogTitle>{t("Delete all recordings?", "সব রেকর্ডিং মুছবে?")}</AlertDialogTitle>
                <AlertDialogDescription>{t("This removes every practice recording saved on this phone.", "এই ফোনে রাখা সব অনুশীলন রেকর্ডিং মুছে যাবে।")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel data-testid="speaking-clear-cancel">{t("Cancel", "বাতিল")}</AlertDialogCancel>
                <AlertDialogAction onClick={clearAll} className="bg-rose-600 hover:bg-rose-700" data-testid="speaking-clear-confirm">{t("Delete", "মুছো")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      {recs.length === 0 ? <p className="rounded-2xl border-2 border-dashed border-stone-200 p-4 text-sm text-stone-500" data-testid="speaking-no-recordings">{t("No recordings yet. Saved tries appear here.", "এখনো কোনো রেকর্ডিং নেই। সংরক্ষিত চেষ্টা এখানে দেখাবে।")}</p> : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {recs.map((rec) => (
            <li key={rec.id} className="flex items-center gap-3 rounded-2xl border-2 border-stone-200 bg-white p-3" data-testid={`speaking-rec-${rec.id}`}>
              <div className="w-24 shrink-0">
                <p className={cn("truncate font-bold text-emerald-900", rec.lang === "sat" ? "font-olchiki text-xl" : "text-base")}>{rec.label}</p>
                <p className="truncate text-xs text-stone-500">{rec.roman || new Date(rec.created).toLocaleDateString()}</p>
              </div>
              <LocalClip blob={rec.blob} testId={`speaking-rec-audio-${rec.id}`} />
              <button onClick={() => remove(rec.id)} aria-label={t("Delete", "মুছো")} data-testid={`speaking-rec-delete-${rec.id}`} className="rounded-full p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Picker({ lang, setLang, topic, setTopic, cats }) {
  const { t, tx } = useAuth();
  return (
    <div className="space-y-3">
      <div className="flex gap-2" data-testid="speaking-lang-toggle">
        <button className={pill(lang === "sat")} onClick={() => setLang("sat")} data-testid="speaking-lang-sat">ᱥᱟᱱᱛᱟᱲᱤ · {t("Santhali", "সাঁওতালি")}</button>
        <button className={pill(lang === "en")} onClick={() => setLang("en")} data-testid="speaking-lang-en">English</button>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="speaking-topics">
        <button className={pill(topic === "mine")} onClick={() => setTopic("mine")} data-testid="speaking-topic-mine">{t("My words", "আমার শব্দ")}</button>
        {cats.map((c) => (
          <button key={c.category_id} className={pill(topic === c.category_id)} onClick={() => setTopic(c.category_id)} data-testid={`speaking-topic-${c.category_id}`}>{tx(c.name)}</button>
        ))}
      </div>
    </div>
  );
}

export default function Speaking() {
  const { t, user } = useAuth();
  const [lang, setLang] = useState((user.settings?.direction || "sat").startsWith("sat") ? "sat" : "en");
  const [topic, setTopic] = useState("greetings");
  const [cats, setCats] = useState([]);
  const [idx, setIdx] = useState(0);
  const [recs, setRecs] = useState([]);
  const words = useWords(lang, topic);
  const reload = useCallback(() => localRecs.list(user.user_id).then(setRecs), [user.user_id]);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { api.get("/categories").then((r) => setCats(r.data.filter((c) => !["alphabet", "digits"].includes(c.category_id)))).catch(() => {}); }, []);
  useEffect(() => setIdx(0), [lang, topic]);
  const word = words?.[idx];

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-testid="speaking-page">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-stone-900 sm:text-4xl">{t("Speaking practice", "কথা বলার অনুশীলন")}</h1>
          <p className="mt-1 text-sm text-stone-600 sm:text-base">{t("Listen, say it, record and compare. Your voice stays on this phone.", "শোনো, বলো, রেকর্ড করো ও মেলাও। তোমার কণ্ঠ এই ফোনেই থাকে।")}</p>
        </div>
        <Character name="piku" mood="hint" size="sm" className="hidden sm:flex" />
      </header>
      <Picker lang={lang} setLang={setLang} topic={topic} setTopic={setTopic} cats={cats} />
      {!words ? <Skeleton className="h-96 rounded-[2rem]" /> : !word ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-stone-200 p-8 text-center" data-testid="speaking-empty">
          <Character name="piku" mood="hint" size="md" float={false} />
          <p className="font-semibold text-stone-700">{topic === "mine" ? t("Finish a lesson first. The words you learn will appear here.", "আগে একটি পাঠ শেষ করো। শেখা শব্দ এখানে দেখাবে।") : t("No words in this topic yet.", "এই বিষয়ে এখনো শব্দ নেই।")}</p>
          <Link to="/learn" className="font-bold text-emerald-700" data-testid="speaking-go-learn">{t("Go to lessons", "পাঠে যাও")}</Link>
        </div>
      ) : (<>
        <div className="flex items-center justify-between">
          <button onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} data-testid="speaking-prev-button" className="flex items-center gap-1 rounded-full px-3 py-2 font-bold text-stone-600 hover:bg-stone-100 disabled:opacity-40">
            <ChevronLeft className="h-5 w-5" /> {t("Back", "আগে")}
          </button>
          <span className="text-sm font-bold text-stone-500" data-testid="speaking-progress">{idx + 1} / {words.length}</span>
          <button onClick={() => setIdx((i) => Math.min(words.length - 1, i + 1))} disabled={idx >= words.length - 1} data-testid="speaking-next-button" className="flex items-center gap-1 rounded-full px-3 py-2 font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40">
            {t("Next", "পরে")} <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <PracticeCard key={`${lang}-${word.vocab_id}`} word={word} lang={lang} onSaved={reload} />
      </>)}
      <MyRecordings recs={recs} onChange={reload} />
    </div>
  );
}
