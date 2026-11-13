import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function Logo({ to = "/", size = "md", light = false, className }) {
  const s = size === "lg" ? "h-14 w-14" : size === "sm" ? "h-9 w-9" : "h-11 w-11";
  return (
    <Link to={to} className={cn("flex items-center gap-2.5", className)} data-testid="app-logo">
      <img src="/icons/icon-192.png" alt="Johar Languages" className={cn(s, "rounded-2xl shadow-md")} />
      <span className="leading-none">
        <span className={cn("block font-display text-xl font-extrabold tracking-tight", light ? "text-white" : "text-emerald-800")}>
          Johar <span className={light ? "text-amber-300" : "text-orange-600"}>Languages</span>
        </span>
        <span className={cn("font-olchiki text-xs", light ? "text-emerald-100" : "text-stone-500")}>ᱡᱚᱦᱟᱨ · জোহার · Hello</span>
      </span>
    </Link>
  );
}
