import { STATUS_META, type LoanStatus } from "@shared/status";
import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  neutral: "bg-ink/[0.06] text-ink/80 border-ink/15",
  info: "bg-ink text-paper border-ink",
  warning: "bg-[#B7791F]/10 text-[#8a5a15] border-[#B7791F]/30",
  success: "bg-[#0F7A4F]/10 text-[#0F7A4F] border-[#0F7A4F]/30",
  danger: "bg-brand/10 text-brand-deep border-brand/30",
};

export function StatusBadge({
  status,
  className,
  showDot = true,
}: {
  status: LoanStatus;
  className?: string;
  showDot?: boolean;
}) {
  const meta = STATUS_META[status];
  if (!meta) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]",
        TONES[meta.tone],
        className,
      )}
    >
      {showDot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {meta.label}
    </span>
  );
}
