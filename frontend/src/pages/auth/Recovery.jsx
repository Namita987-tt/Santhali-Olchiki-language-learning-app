import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Loader2, MailCheck } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Splash } from "@/components/Guards";
import { AuthLayout, inputCls, primaryBtn, linkCls, Link } from "./AuthLayout";

export function ForgotPassword() {
  const { t } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await api.post("/auth/forgot-password", { email }); setSent(true); } catch (err) { setError(formatApiError(err)); } finally { setBusy(false); }
  };
  return (
    <AuthLayout testId="forgot-page" title={t("Reset your password", "পাসওয়ার্ড রিসেট করো")} character="piku" mood="hint"
      subtitle={t("No worries! I'll send you a reset link.", "চিন্তা নেই! আমি একটি রিসেট লিংক পাঠাচ্ছি।")}>
      {sent ? (
        <div className="rounded-3xl border-2 border-emerald-200 bg-emerald-50 p-5" data-testid="forgot-sent">
          <MailCheck className="h-8 w-8 text-emerald-600" />
          <p className="mt-2 font-bold text-emerald-900">{t("Check your inbox", "তোমার ইনবক্স দেখো")}</p>
          <p className="mt-1 text-sm text-emerald-800">{t("If an account exists for this email, a reset link is on its way. It expires in 1 hour.", "এই ইমেলের অ্যাকাউন্ট থাকলে একটি রিসেট লিংক পাঠানো হয়েছে। এটি ১ ঘণ্টা কার্যকর থাকবে।")}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="femail">{t("Email", "ইমেল")}</Label>
            <Input id="femail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid="forgot-email-input" /></div>
          {error && <p className="text-sm font-semibold text-red-700" data-testid="forgot-error">{error}</p>}
          <button type="submit" disabled={busy} className={primaryBtn} data-testid="forgot-submit-button">{busy && <Loader2 className="h-5 w-5 animate-spin" />}{t("Send reset link", "রিসেট লিংক পাঠাও")}</button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className={linkCls} data-testid="forgot-back-login">{t("Back to log in", "লগ ইনে ফেরো")}</Link></p>
    </AuthLayout>
  );
}

export function ResetPassword() {
  const { t } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const token = params.get("token") || "";
  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setError(t("Password must be at least 8 characters.", "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"));
    if (pw !== confirm) return setError(t("Passwords do not match.", "পাসওয়ার্ড মিলছে না।"));
    setBusy(true); setError("");
    try { await api.post("/auth/reset-password", { token, password: pw }); setDone(true); } catch (err) { setError(formatApiError(err)); } finally { setBusy(false); }
  };
  return (
    <AuthLayout testId="reset-page" title={t("Choose a new password", "নতুন পাসওয়ার্ড বেছে নাও")} subtitle={t("Almost there!", "প্রায় হয়ে গেছে!")}>
      {done ? (
        <div className="space-y-4" data-testid="reset-done">
          <p className="rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-900">{t("Your password has been changed. You can log in now.", "তোমার পাসওয়ার্ড বদলানো হয়েছে। এখন লগ ইন করতে পারো।")}</p>
          <button onClick={() => navigate("/login")} className={primaryBtn} data-testid="reset-go-login">{t("Log in", "লগ ইন")}</button>
        </div>
      ) : !token ? (
        <p className="text-red-700" data-testid="reset-missing-token">{t("This reset link is incomplete. Please request a new one.", "লিংকটি অসম্পূর্ণ। নতুন লিংক চাও।")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="np">{t("New password", "নতুন পাসওয়ার্ড")}</Label>
            <Input id="np" type="password" required value={pw} onChange={(e) => setPw(e.target.value)} className={inputCls} data-testid="reset-password-input" /></div>
          <div className="space-y-1.5"><Label htmlFor="cp">{t("Confirm password", "পাসওয়ার্ড নিশ্চিত করো")}</Label>
            <Input id="cp" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputCls} data-testid="reset-confirm-input" /></div>
          {error && <p className="text-sm font-semibold text-red-700" data-testid="reset-error">{error}</p>}
          <button type="submit" disabled={busy} className={primaryBtn} data-testid="reset-submit-button">{busy && <Loader2 className="h-5 w-5 animate-spin" />}{t("Save new password", "নতুন পাসওয়ার্ড সংরক্ষণ করো")}</button>
        </form>
      )}
    </AuthLayout>
  );
}

export function AuthCallback() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const sid = new URLSearchParams(location.hash.slice(1)).get("session_id");
    (async () => {
      try {
        const { data } = await api.post("/auth/google/session", { session_id: sid });
        setUser(data);
        window.history.replaceState(null, "", window.location.pathname);
        navigate(data.onboarded ? "/home" : "/onboarding", { replace: true, state: { user: data } });
      } catch {
        setUser(false);
        navigate("/login", { replace: true });
      }
    })();
  }, [location.hash, navigate, setUser]);
  return <Splash />;
}
