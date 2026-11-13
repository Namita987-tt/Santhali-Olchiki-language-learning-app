import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

const AuthCtx = createContext(null);
const SIZES = { normal: "16px", large: "18px", xlarge: "20px" };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = checking, false = signed out
  const [guestLang, setGuestLangState] = useState(() => localStorage.getItem("johar_lang") || "en");

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
      return data;
    } catch {
      setUser(false);
      return false;
    }
  }, []);

  useEffect(() => {
    if (window.location.hash?.includes("session_id=")) return; // AuthCallback exchanges it first
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try { await api.post("/auth/logout"); } catch { /* ignore */ }
    setUser(false);
  }, []);

  const updateSettings = useCallback(async (patch) => {
    const { data } = await api.patch("/me/settings", patch);
    setUser(data);
    return data;
  }, []);

  const setGuestLang = useCallback((l) => { localStorage.setItem("johar_lang", l); setGuestLangState(l); }, []);

  const lang = (user && user.settings?.interface_lang) || guestLang;
  const textSize = (user && user.settings?.text_size) || "normal";
  const soundOn = user ? user.settings?.sound !== false : true;

  useEffect(() => {
    document.documentElement.style.fontSize = SIZES[textSize] || SIZES.normal;
    document.documentElement.lang = lang === "bn" ? "bn" : lang === "sat" ? "sat" : "en";
  }, [textSize, lang]);

  const t = useCallback((en, bn, sat) => (lang === "bn" ? bn ?? en : lang === "sat" ? sat ?? en : en), [lang]);
  const tx = useCallback((obj) => {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[lang] || obj.en || obj.bn || "";
  }, [lang]);
  const patchUser = useCallback((partial) => setUser((u) => (u ? { ...u, ...partial } : u)), []);

  const value = useMemo(() => ({ user, setUser, refresh, logout, updateSettings, lang, t, tx, setGuestLang, patchUser, soundOn }),
    [user, refresh, logout, updateSettings, lang, t, tx, setGuestLang, patchUser, soundOn]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
