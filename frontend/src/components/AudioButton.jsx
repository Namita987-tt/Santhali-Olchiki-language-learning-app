import { useEffect, useState } from "react";
import { Volume2, Turtle } from "lucide-react";
import { playAudioSpec, stopAll } from "@/lib/audio";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const SIZE = { sm: "h-9 w-9", md: "h-12 w-12", lg: "h-20 w-20" };
const ICON = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-9 w-9" };

export function AudioButton({ spec, size = "md", testId = "audio-play-button", showSlow = false, autoPlay = false, className }) {
  const { t } = useAuth();
  const [playing, setPlaying] = useState(false);
  const usable = spec && (spec.text || spec.roman || spec.file_id);
  const approx = usable && !spec.file_id && spec.lang === "sat";

  const play = (rate = 1) => {
    setPlaying(true);
    playAudioSpec(spec, { rate, onEnd: () => setPlaying(false) });
    setTimeout(() => setPlaying(false), 6000);
  };

  useEffect(() => {
    if (autoPlay && usable) play();
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, spec?.text, spec?.file_id]);

  if (!usable) return null;
  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn("inline-flex items-center gap-2", className)}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); play(1); }}
              data-testid={testId}
              aria-label={t("Play pronunciation", "উচ্চারণ শোনো")}
              className={cn("btn-3d relative flex items-center justify-center rounded-2xl bg-sky-500 text-white shadow-[0_4px_0_0_#0369a1] hover:bg-sky-600",
                SIZE[size], playing && "ring-4 ring-sky-200")}
            >
              <Volume2 className={cn(ICON[size], playing && "animate-pulse")} />
              {approx && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-400" />}
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-xs">
            {spec.file_id ? t("Recorded pronunciation", "রেকর্ড করা উচ্চারণ")
              : approx ? t("Approximate computer voice reading the Roman spelling — not yet a verified native recording.",
                "রোমান বানান পড়া আনুমানিক কম্পিউটার কণ্ঠ — এখনো যাচাই করা স্থানীয় রেকর্ডিং নয়।")
                : t("Computer voice", "কম্পিউটার কণ্ঠ")}
          </TooltipContent>
        </Tooltip>
        {showSlow && (
          <button type="button" onClick={(e) => { e.stopPropagation(); play(0.6); }} data-testid={`${testId}-slow`}
            aria-label={t("Play slowly", "ধীরে শোনো")}
            className="btn-3d flex h-9 w-9 items-center justify-center rounded-xl border-2 border-sky-200 bg-white text-sky-600 hover:bg-sky-50">
            <Turtle className="h-4 w-4" />
          </button>
        )}
      </div>
    </TooltipProvider>
  );
}
