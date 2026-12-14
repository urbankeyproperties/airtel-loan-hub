import { Link } from "wouter";
import { ArrowUpRight, Check } from "lucide-react";
import type { LoanProduct } from "@shared/loan";
import { formatBps } from "@shared/loan";
import { kes } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ProductCard({ product, index, featured = false }: { product: LoanProduct; index: number; featured?: boolean }) {
  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-2xl border p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-7",
        featured
          ? "border-ink bg-ink text-paper shadow-[8px_8px_0_0_#E40000]"
          : "border-ink/15 bg-white hover:border-ink/40",
      )}
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "font-mono text-[11px] tracking-[0.2em]",
            featured ? "text-paper/40" : "text-muted-foreground",
          )}
        >
          {String(index + 1).padStart(2, "0")}
        </span>
        {featured && (
          <span className="rounded-full bg-brand px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-white">
            Most taken
          </span>
        )}
      </div>

      <h3 className="mt-5 font-display text-2xl font-bold tracking-tight">{product.name}</h3>
      <p className={cn("mt-1 text-sm", featured ? "text-paper/65" : "text-muted-foreground")}>
        {product.tagline}
      </p>

      <div className="mt-6">
        <p className={cn("font-mono text-[10px] uppercase tracking-[0.14em]", featured ? "text-paper/40" : "text-muted-foreground")}>
          Borrow
        </p>
        <p className="mt-1 font-display text-[26px] font-bold leading-none tracking-tight">
          {kes(product.minAmount)}
          <span className={cn("mx-1 text-base font-normal", featured ? "text-paper/40" : "text-muted-foreground")}>
            –
          </span>
          {kes(product.maxAmount)}
        </p>
      </div>

      <ul className={cn("mt-5 space-y-2 text-[13px]", featured ? "text-paper/75" : "text-ink/75")}>
        {[
          `${product.terms[0]}${product.terms.length > 1 ? ` – ${product.terms[product.terms.length - 1]}` : ""} month${product.terms[product.terms.length - 1] > 1 ? "s" : ""}`,
          `${formatBps(product.rateBps)} flat monthly interest`,
          `${formatBps(product.feeBps)} one-off service fee`,
        ].map((line) => (
          <li key={line} className="flex items-start gap-2">
            <Check className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", featured ? "text-brand" : "text-[#0F7A4F]")} />
            {line}
          </li>
        ))}
      </ul>

      <Link
        href={`/apply?product=${product.id}`}
        className={cn(
          "mt-7 flex items-center justify-between rounded-full border px-5 py-3 text-[13px] font-semibold transition-colors",
          featured
            ? "border-paper/25 text-paper hover:border-brand hover:bg-brand hover:text-white"
            : "border-ink/20 text-ink hover:border-ink hover:bg-ink hover:text-paper",
        )}
      >
        Apply for {product.name.replace("Airtel ", "")}
        <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </Link>
    </article>
  );
}
