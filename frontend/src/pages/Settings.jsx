import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, LogOut, Trash2, ShieldCheck, Mic, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { localRecs } from "@/lib/localRecordings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

const card = "rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[0_5px_0_0_#e7e5e4] sm:p-6";
const btn = "btn-3d flex items-center justify-center gap-2 rounded-2xl px-5 py-3 font-bold disabled:opacity-60";

function Section({ title, children, testId }) {
  return <section className={card} data-testid={testId}><h2 className="font-display text-xl font-extrabold">{title}</h2><div className="mt-4 space-y-5">{children}</div></section>;
}

function Pills({ value, options, onChange, testPrefix }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} data-testid={`${testPrefix}-${k}`}
          className={cn("rounded-full border-2 px-4 py-1.5 text-sm font-bold transition-colors", value === k ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-emerald-300")}>{l}</button>
      ))}
    </div>
  );
}

function useSave() {
  const { updateSettings, t } = useAuth();
  return async (patch) => {
    try { await updateSettings(patch); toast.success(t("Saved", "সংরক্ষিত")); } catch (e) { toast.error(formatApiError(e)); }
  };
}

function ProfileSection() {
  const { user, setUser, t } = useAuth();
  const [name, setName] = useState(user.name || "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { const { data } = await api.patch("/me/profile", { name }); setUser(data); toast.success(t("Name updated", "নাম হালনাগাদ হয়েছে")); }
    catch (e) { toast.error(formatApiError(e)); } finally { setBusy(false); }
  };
  return (
    <Section title={t("Profile", "প্রোফাইল")} testId="settings-profile">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5"><Label htmlFor="sname">{t("Your name", "তোমার নাম")}</Label>
          <Input id="sname" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl border-2" data-testid="settings-name-input" /></div>
        <button onClick={save} disabled={busy || !name.trim() || name === user.name} className={cn(btn, "bg-emerald-600 text-white shadow-[0_4px_0_0_#166534]")} data-testid="settings-name-save">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}{t("Save", "সংরক্ষণ")}</button>
      </div>
      <p className="text-sm text-stone-500" data-testid="settings-email">{user.email}</p>
    </Section>
  );
}

function LearningSection() {
  const { user, t, setGuestLang } = useAuth();
  const save = useSave();
  const s = user.settings || {};
  const dirs = [["sat_via_en", t("Santhali through English", "ইংরেজির মাধ্যমে সাঁওতালি")], ["sat_via_bn", t("Santhali through Bengali", "বাংলার মাধ্যমে সাঁওতালি")],
    ["en_via_bn", t("English through Bengali", "বাংলার মাধ্যমে ইংরেজি")], ["en_via_sat", t("English through Santhali", "সাঁওতালির মাধ্যমে ইংরেজি")]];
  return (
    <Section title={t("Language & learning", "ভাষা ও শেখা")} testId="settings-learning">
      <div className="space-y-2"><Label>{t("App language", "অ্যাপের ভাষা")}</Label>
        <Pills value={s.interface_lang || "en"} testPrefix="settings-lang" onChange={(v) => { setGuestLang(v); save({ interface_lang: v }); }}
          options={[["en", "English"], ["bn", "বাংলা"], ["sat", "ᱥᱟᱱᱛᱟᱲᱤ"]]} /></div>
      <div className="space-y-2"><Label>{t("What I'm learning", "আমি যা শিখছি")}</Label>
        <Select value={s.direction || "sat_via_en"} onValueChange={(v) => save({ direction: v })}>
          <SelectTrigger className="h-12 rounded-2xl border-2" data-testid="settings-direction-select"><SelectValue /></SelectTrigger>
          <SelectContent>{dirs.map(([k, l]) => <SelectItem key={k} value={k} data-testid={`settings-direction-${k}`}>{l}</SelectItem>)}</SelectContent>
        </Select></div>
      <div className="space-y-2"><Label>{t("Daily goal", "দৈনিক লক্ষ্য")}</Label>
        <Pills value={s.daily_goal || 20} testPrefix="settings-goal" onChange={(v) => save({ daily_goal: v })}
          options={[[10, "10 XP"], [20, "20 XP"], [30, "30 XP"], [50, "50 XP"]]} /></div>
    </Section>
  );
}

function DisplaySection() {
  const { user, t } = useAuth();
  const save = useSave();
  const s = user.settings || {};
  return (
    <Section title={t("Sound & text", "শব্দ ও লেখা")} testId="settings-display">
      <div className="flex items-center justify-between gap-4"><Label htmlFor="ssound">{t("Sound effects", "শব্দ প্রভাব")}</Label>
        <Switch id="ssound" checked={s.sound !== false} onCheckedChange={(v) => save({ sound: v })} data-testid="settings-sound-switch" /></div>
      <div className="space-y-2"><Label>{t("Text size", "লেখার আকার")}</Label>
        <Pills value={s.text_size || "normal"} testPrefix="settings-text" onChange={(v) => save({ text_size: v })}
          options={[["normal", t("Normal", "সাধারণ")], ["large", t("Large", "বড়")], ["xlarge", t("Extra large", "অনেক বড়")]]} /></div>
    </Section>
  );
}

function RecordingSection() {
  const { user, t } = useAuth();
  const save = useSave();
  const clear = async () => { await localRecs.clearUser(user.user_id); toast.success(t("Recordings deleted from this phone", "এই ফোন থেকে রেকর্ডিং মুছে ফেলা হয়েছে")); };
  return (
    <Section title={t("Voice recordings", "কণ্ঠ রেকর্ডিং")} testId="settings-recordings">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3"><Mic className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          <p className="text-sm text-stone-600">{t("Allow saving my practice recordings. They are kept only on this phone and are never uploaded.", "আমার অনুশীলনের রেকর্ডিং সংরক্ষণের অনুমতি দিচ্ছি। এগুলো শুধু এই ফোনে থাকে, কখনো আপলোড হয় না।")}</p></div>
        <Switch checked={!!user.settings?.recording_consent} onCheckedChange={(v) => save({ recording_consent: v })} data-testid="settings-recording-consent-switch" />
      </div>
      <button onClick={clear} className={cn(btn, "border-2 border-stone-300 bg-white text-stone-700")} data-testid="settings-clear-recordings"><Trash2 className="h-4 w-4" />{t("Delete recordings on this phone", "এই ফোনের রেকর্ডিং মুছে ফেলো")}</button>
    </Section>
  );
}

function PasswordForm() {
  const { t } = useAuth();
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error(t("New password must be at least 8 characters.", "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"));
    setBusy(true);
    try { await api.post("/auth/change-password", { current_password: cur, new_password: pw }); setCur(""); setPw(""); toast.success(t("Password changed", "পাসওয়ার্ড বদলানো হয়েছে")); }
    catch (err) { toast.error(formatApiError(err)); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" data-testid="settings-password-form">
      <div className="space-y-1.5"><Label htmlFor="cpw">{t("Current password", "বর্তমান পাসওয়ার্ড")}</Label><Input id="cpw" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} className="h-12 rounded-2xl border-2" data-testid="settings-current-password" /></div>
      <div className="space-y-1.5"><Label htmlFor="npw">{t("New password", "নতুন পাসওয়ার্ড")}</Label><Input id="npw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-12 rounded-2xl border-2" data-testid="settings-new-password" /></div>
      <button type="submit" disabled={busy || !cur || !pw} className={cn(btn, "bg-emerald-600 text-white shadow-[0_4px_0_0_#166534]")} data-testid="settings-password-submit">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}{t("Change", "বদলাও")}</button>
    </form>
  );
}

function AccountSection() {
  const { user, t, logout, setUser } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState("");
  const isAdmin = user.role === "admin";
  const remove = async () => {
    try { await api.delete("/me", { data: { confirm } }); setUser(false); navigate("/", { replace: true }); } catch (e) { toast.error(formatApiError(e)); }
  };
  return (
    <Section title={t("Account", "অ্যাকাউন্ট")} testId="settings-account">
      {isAdmin ? (
        <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900" data-testid="settings-admin-note"><ShieldCheck className="h-5 w-5" />{t("Admin account — signs in with Google only.", "অ্যাডমিন অ্যাকাউন্ট — শুধু Google দিয়ে সাইন ইন।")}</p>
      ) : (
        <p className="text-sm text-stone-600" data-testid="settings-signin-methods">{t("Sign-in methods", "সাইন-ইন পদ্ধতি")}: <b>{(user.auth_providers || []).map((p) => (p === "google" ? "Google" : t("Email & password", "ইমেল ও পাসওয়ার্ড"))).join(", ")}</b></p>
      )}
      {!isAdmin && user.has_password && <PasswordForm />}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button onClick={async () => { await logout(); navigate("/", { replace: true }); }} className={cn(btn, "border-2 border-stone-300 bg-white text-stone-700")} data-testid="settings-logout-button"><LogOut className="h-4 w-4" />{t("Log out", "লগ আউট")}</button>
        <AlertDialog>
          <AlertDialogTrigger asChild><button className={cn(btn, "border-2 border-red-200 bg-red-50 text-red-700")} data-testid="settings-delete-account-button"><Trash2 className="h-4 w-4" />{t("Delete my account", "আমার অ্যাকাউন্ট মুছে ফেলো")}</button></AlertDialogTrigger>
          <AlertDialogContent className="rounded-3xl" data-testid="settings-delete-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Delete your account?", "অ্যাকাউন্ট মুছে ফেলবে?")}</AlertDialogTitle>
              <AlertDialogDescription>{t("Your progress, XP and badges will be deleted forever. Type DELETE to confirm.", "তোমার অগ্রগতি, XP ও ব্যাজ চিরতরে মুছে যাবে। নিশ্চিত করতে DELETE লেখো।")}</AlertDialogDescription>
            </AlertDialogHeader>
            <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" className="h-12 rounded-2xl border-2" data-testid="settings-delete-confirm-input" />
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="settings-delete-cancel">{t("Cancel", "বাতিল")}</AlertDialogCancel>
              <AlertDialogAction disabled={confirm !== "DELETE"} onClick={remove} className="bg-red-600 hover:bg-red-700" data-testid="settings-delete-confirm">{t("Delete forever", "চিরতরে মুছে ফেলো")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Section>
  );
}

export default function Settings() {
  const { t } = useAuth();
  return (
    <div className="mx-auto max-w-3xl space-y-5" data-testid="settings-page">
      <h1 className="font-display text-4xl font-extrabold text-stone-900 sm:text-5xl">{t("Settings", "সেটিংস")}</h1>
      <ProfileSection />
      <LearningSection />
      <DisplaySection />
      <RecordingSection />
      <AccountSection />
    </div>
  );
}
