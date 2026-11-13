import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { LOGIN } from "@/constants/testIds";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout, GoogleButton, OrLine, inputCls, primaryBtn, linkCls, Link } from "./AuthLayout";

export default function Login() {
  const { t, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      setUser(data);
      navigate(data.onboarded ? location.state?.from || "/home" : "/onboarding", { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout testId="login-page" title={t("Welcome back!", "আবার স্বাগতম!")} subtitle={t("Johar! Ready to continue your streak?", "জোহার! আজও শেখা চালিয়ে যাবে?")}>
      <GoogleButton />
      <OrLine />
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">{t("Email", "ইমেল")}</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid={LOGIN.emailInput} />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("Password", "পাসওয়ার্ড")}</Label>
            <Link to="/forgot-password" className="text-sm font-semibold text-sky-700 hover:underline" data-testid={LOGIN.forgotPasswordLink}>{t("Forgot password?", "পাসওয়ার্ড ভুলে গেছ?")}</Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} data-testid={LOGIN.passwordInput} />
        </div>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" data-testid="login-error">{error}</p>}
        <button type="submit" disabled={busy} className={primaryBtn} data-testid={LOGIN.submitButton}>
          {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t("Log in", "লগ ইন")}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        {t("New here?", "নতুন?")} <Link to="/register" className={linkCls} data-testid={LOGIN.registerLink}>{t("Create an account", "অ্যাকাউন্ট তৈরি করো")}</Link>
      </p>
    </AuthLayout>
  );
}
