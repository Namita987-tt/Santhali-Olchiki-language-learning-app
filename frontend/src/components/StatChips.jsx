import { Flame, Heart, Zap, Crown } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

export function StatChips({ compact = false, className }) {
  const { user, t } = useAuth();
  if (!user) return null;
  const chip = "flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-extrabold";
  return (
    <div className={cn("flex items-center gap-1.5", className)} data-testid="stat-chips">
      <span className={cn(chip, "bg-orange-50 text-orange-600")} title={t("Day streak", "টানা দিন")} data-testid="stat-streak">
        <Flame className={cn("h-4 w-4", user.streak?.active_today && "fill-orange-500")} /> {user.streak?.current ?? 0}
      </span>
      <span className={cn(chip, "bg-amber-50 text-amber-600")} title="XP" data-testid="stat-xp">
        <Zap className="h-4 w-4 fill-amber-400" /> {user.xp_total ?? 0}
      </span>
      <span className={cn(chip, "bg-rose-50 text-rose-600")} title={t("Hearts", "হার্ট")} data-testid="stat-hearts">
        <Heart className="h-4 w-4 fill-rose-500" /> {user.hearts?.count ?? 0}
      </span>
      {!compact && (
        <span className={cn(chip, "bg-emerald-50 text-emerald-700")} title={t("Level", "স্তর")} data-testid="stat-level">
          <Crown className="h-4 w-4" /> {user.level?.level ?? 1}
        </span>
      )}
    </div>
  );
}
