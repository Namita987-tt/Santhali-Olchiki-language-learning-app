import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { api, formatApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { REGISTER } from "@/constants/testIds";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout, GoogleButton, OrLine, inputCls, primaryBtn, linkCls, Link } from "./AuthLayout";

export default function Register() {
  const { t, setUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) return setError(t("Password must be at least 8 characters.", "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"));
    if (form.password !== form.confirm) return setError(t("Passwords do not match.", "পাসওয়ার্ড মিলছে না।"));
    setBusy(true);
    try {
      const { data } = await api.post("/auth/register", { name: form.name, email: form.email, password: form.password });
      setUser(data);
      navigate("/onboarding", { replace: true });
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout testId="register-page" title={t("Create your account", "তোমার অ্যাকাউন্ট তৈরি করো")} character="marang" mood="happy"
      subtitle={t("Your progress is saved safely — on any device.", "তোমার অগ্রগতি নিরাপদে সংরক্ষিত থাকে — যেকোনো ডিভাইসে।")}>
      <GoogleButton />
      <OrLine />
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="name">{t("Your name", "তোমার নাম")}</Label>
          <Input id="name" required maxLength={80} value={form.name} onChange={set("name")} className={inputCls} data-testid={REGISTER.nameInput} /></div>
        <div className="space-y-1.5"><Label htmlFor="remail">{t("Email", "ইমেল")}</Label>
          <Input id="remail" type="email" autoComplete="email" required value={form.email} onChange={set("email")} className={inputCls} data-testid={REGISTER.emailInput} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="rpass">{t("Password", "পাসওয়ার্ড")}</Label>
            <Input id="rpass" type="password" autoComplete="new-password" required value={form.password} onChange={set("password")} className={inputCls} data-testid={REGISTER.passwordInput} /></div>
          <div className="space-y-1.5"><Label htmlFor="rconfirm">{t("Confirm", "নিশ্চিত করো")}</Label>
            <Input id="rconfirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={set("confirm")} className={inputCls} data-testid={REGISTER.passwordConfirmInput} /></div>
        </div>
        <p className="text-xs text-stone-500">{t("At least 8 characters.", "কমপক্ষে ৮ অক্ষর।")}</p>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" data-testid="register-error">{error}</p>}
        <button type="submit" disabled={busy} className={primaryBtn} data-testid={REGISTER.submitButton}>
          {busy && <Loader2 className="h-5 w-5 animate-spin" />} {t("Create account", "অ্যাকাউন্ট তৈরি করো")}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-stone-600">
        {t("Already learning with us?", "আগে থেকেই শিখছ?")} <Link to="/login" className={linkCls} data-testid={REGISTER.loginLink}>{t("Log in", "লগ ইন")}</Link>
      </p>
    </AuthLayout>
  );
}
