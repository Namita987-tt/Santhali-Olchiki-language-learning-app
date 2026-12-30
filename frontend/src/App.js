import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { Protected, GuestOnly, AdminOnly } from "@/components/Guards";
import AppShell from "@/components/AppShell";
import Landing from "@/pages/Landing";
import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";
import { ForgotPassword, ResetPassword, AuthCallback } from "@/pages/auth/Recovery";
import Onboarding from "@/pages/Onboarding";
import Home from "@/pages/Home";
import Learn from "@/pages/Learn";
import LessonPlayer from "@/pages/LessonPlayer";
import Vocabulary from "@/pages/Vocabulary";
import Profile from "@/pages/Profile";
import Settings from "@/pages/Settings";
import Alphabet from "@/pages/Alphabet";
import Speaking from "@/pages/Speaking";
import Heritage from "@/pages/Heritage";
import Admin from "@/pages/Admin";
import SpeakJili from "@/pages/SpeakJili";
import ConversationPlayer from "@/pages/ConversationPlayer";
import ComingSoon from "@/pages/ComingSoon";

const guest = (el) => <GuestOnly>{el}</GuestOnly>;
const soon = (f) => <ComingSoon feature={f} />;

function AppRouter() {
  const location = useLocation();
  // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <Routes>
      <Route path="/" element={guest(<Landing />)} />
      <Route path="/login" element={guest(<Login />)} />
      <Route path="/register" element={guest(<Register />)} />
      <Route path="/forgot-password" element={guest(<ForgotPassword />)} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/onboarding" element={<Protected allowNotOnboarded><Onboarding /></Protected>} />
      <Route path="/lesson/:lessonId" element={<Protected><LessonPlayer /></Protected>} />
      <Route path="/practice/:mode" element={<Protected><LessonPlayer /></Protected>} />
      <Route path="/speak/:cid" element={<Protected><ConversationPlayer /></Protected>} />
      <Route element={<Protected><AppShell /></Protected>}>
        <Route path="/home" element={<Home />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/vocabulary" element={<Vocabulary />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/alphabet" element={<Alphabet />} />
        <Route path="/speak" element={<SpeakJili />} />
        <Route path="/speaking" element={<Speaking />} />
        <Route path="/heritage" element={<Heritage />} />
        <Route path="/contribute" element={soon("contribute")} />
        <Route path="/admin/*" element={<AdminOnly><Admin /></AdminOnly>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
        <Toaster theme="light" position="top-center" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}
