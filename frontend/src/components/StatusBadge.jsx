import { ShieldCheck, AlertTriangle, PencilLine } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const STYLE = {
  verified: "bg-emerald-50 text-emerald-800 border-emerald-200",
  needs_review: "bg-amber-50 text-amber-800 border-amber-300",
  draft: "bg-stone-100 text-stone-600 border-stone-300",
};

export function StatusBadge({ status, className, testId }) {
  const { t } = useAuth();
  if (!status) return null;
  const Icon = status === "verified" ? ShieldCheck : status === "needs_review" ? AlertTriangle : PencilLine;
  const label = status === "verified" ? t("Verified", "যাচাইকৃত") : status === "needs_review" ? t("Needs Review", "পর্যালোচনা বাকি") : t("Draft", "খসড়া");
  return (
    <span data-testid={testId || `status-badge-${status}`}
      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide", STYLE[status], className)}>
      <Icon className="h-3 w-3" /> {label}
    </span>
  );
}
