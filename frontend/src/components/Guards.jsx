import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--canvas)]" data-testid="app-splash">
      <img src="/characters/piku_happy.webp" alt="Piku" className="char-float h-28" />
      <p className="mt-4 font-display text-xl font-bold text-emerald-800">Johar Languages</p>
      <div className="mt-3 h-1.5 w-32 overflow-hidden rounded-full bg-emerald-100">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-500" />
      </div>
    </div>
  );
}

export function Protected({ children, allowNotOnboarded = false }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === null) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!user.onboarded && !allowNotOnboarded) return <Navigate to="/onboarding" replace />;
  return children;
}

export function GuestOnly({ children }) {
  const { user } = useAuth();
  if (user === null) return <Splash />;
  if (user) return <Navigate to={user.onboarded ? "/home" : "/onboarding"} replace />;
  return children;
}

export function StaffOnly({ children }) {
  const { user } = useAuth();
  if (!user || !["admin", "reviewer"].includes(user.role)) return <Navigate to="/home" replace />;
  return children;
}
