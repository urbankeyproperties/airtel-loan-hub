import { cn } from "@/lib/utils";

type LogoProps = {
  variant?: "ink" | "light";
  showLabel?: boolean;
  className?: string;
  markOnly?: boolean;
};

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-9 w-9 shrink-0", className)} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#E40000" />
      <path
        d="M9.2 23.4c0-8.4 5.4-12.6 14.4-12.6"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="23.6" cy="10.8" r="2.5" fill="#ffffff" />
    </svg>
  );
}

export function Logo({ variant = "ink", showLabel = true, className, markOnly = false }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {!markOnly && (
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              "font-display text-[23px] font-extrabold leading-none tracking-[-0.045em]",
              variant === "light" ? "text-paper" : "text-ink",
            )}
          >
            airtel
          </span>
          {showLabel && (
            <span
              className={cn(
                "hidden border-l pl-2 font-mono text-[9px] uppercase leading-tight tracking-[0.22em] sm:block",
                variant === "light" ? "border-paper/30 text-paper/70" : "border-ink/25 text-ink/60",
              )}
            >
              Loan
              <br />
              Hub
            </span>
          )}
        </span>
      )}
    </span>
  );
}
