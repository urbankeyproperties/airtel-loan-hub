import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, ChevronDown } from "lucide-react";
import { PRODUCTS, PRODUCT_MAP, formatBps, quoteLoan, type ProductId } from "@shared/loan";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { kes, formatDate } from "@/lib/format";
import { installmentDueDate } from "@shared/loan";
import { cn } from "@/lib/utils";

type CalculatorProps = {
  initialProduct?: ProductId;
  initialAmount?: number;
  initialTerm?: number;
  onApply?: (values: { productId: ProductId; amount: number; termMonths: number }) => void;
  className?: string;
  showSchedule?: boolean;
};

function clampAmount(productId: ProductId, value: number) {
  const product = PRODUCT_MAP[productId];
  const stepped = Math.round(value / product.step) * product.step;
  return Math.min(product.maxAmount, Math.max(product.minAmount, stepped));
}

export function Calculator({
  initialProduct = "flex",
  initialAmount,
  initialTerm,
  onApply,
  className,
  showSchedule = true,
}: CalculatorProps) {
  const [productId, setProductId] = useState<ProductId>(initialProduct);
  const product = PRODUCT_MAP[productId];
  const [amount, setAmount] = useState(() => clampAmount(initialProduct, initialAmount ?? 25_000));
  const [termMonths, setTermMonths] = useState(() =>
    product.terms.includes(initialTerm ?? 0) ? (initialTerm as number) : product.terms[Math.min(2, product.terms.length - 1)],
  );

  const quote = useMemo(() => quoteLoan(productId, amount, termMonths), [productId, amount, termMonths]);
  const schedule = useMemo(
    () =>
      quote.installments.map((installment) => ({
        ...installment,
        dueDate: installmentDueDate(new Date(), installment.no),
      })),
    [quote],
  );

  const chooseProduct = (nextId: ProductId) => {
    const next = PRODUCT_MAP[nextId];
    setProductId(nextId);
    setAmount(clampAmount(nextId, amount));
    if (!next.terms.includes(termMonths)) {
      setTermMonths(next.terms[Math.min(2, next.terms.length - 1)]);
    }
  };

  const applyHref = `/apply?product=${productId}&amount=${amount}&term=${termMonths}`;

  return (
    <div className={cn("grid overflow-hidden rounded-2xl border border-ink/15 bg-white lg:grid-cols-[1.15fr_1fr]", className)}>
      <div className="p-6 sm:p-8">
        <p className="eyebrow text-muted-foreground">01 — Choose a product</p>
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-paper p-1.5">
          {PRODUCTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseProduct(item.id)}
              className={cn(
                "rounded-lg px-2 py-2.5 text-center text-[12.5px] font-semibold transition-colors",
                item.id === productId ? "bg-ink text-paper shadow-sm" : "text-ink/60 hover:text-ink",
              )}
            >
              {item.name.replace("Airtel ", "")}
            </button>
          ))}
        </div>

        <div className="mt-8">
          <div className="flex items-end justify-between">
            <label htmlFor="loan-amount" className="eyebrow text-muted-foreground">
              02 — How much
            </label>
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              {kes(product.minAmount)} – {kes(product.maxAmount)}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-ink/15 bg-paper/60 px-4 py-3 focus-within:border-ink">
            <span className="font-mono text-xs text-muted-foreground">KES</span>
            <input
              id="loan-amount"
              type="number"
              inputMode="numeric"
              value={amount}
              min={product.minAmount}
              max={product.maxAmount}
              step={product.step}
              onChange={(event) => setAmount(Number(event.target.value) || 0)}
              onBlur={() => setAmount(clampAmount(productId, amount))}
              className="tnum w-full bg-transparent font-display text-2xl font-bold tracking-tight outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </div>
          <Slider
            className="mt-5"
            value={[Math.min(product.maxAmount, Math.max(product.minAmount, amount))]}
            min={product.minAmount}
            max={product.maxAmount}
            step={product.step}
            onValueChange={([value]) => setAmount(value)}
          />
        </div>

        <div className="mt-8">
          <p className="eyebrow text-muted-foreground">03 — For how long</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.terms.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setTermMonths(term)}
                className={cn(
                  "rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors",
                  term === termMonths
                    ? "border-ink bg-ink text-paper"
                    : "border-ink/20 text-ink/70 hover:border-ink/50",
                )}
              >
                {term} {term === 1 ? "month" : "months"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex items-start gap-3 rounded-xl bg-paper/70 p-4">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 font-mono text-[10px] font-bold text-brand">
            %
          </span>
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            {formatBps(product.rateBps)} flat monthly interest plus a {formatBps(product.feeBps)} one-off
            service fee. No hidden charges — the total below is what you repay.
          </p>
        </div>
      </div>

      <div className="relative flex flex-col justify-between bg-ink p-6 text-paper sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(120% 80% at 100% 0%, rgba(228,0,0,0.55) 0%, rgba(228,0,0,0) 60%)",
          }}
        />
        <div className="relative">
          <p className="eyebrow text-paper/50">Your monthly repayment</p>
          <p className="mt-3 font-display text-[44px] font-bold leading-none tracking-[-0.04em] sm:text-[52px]">
            {kes(quote.monthlyPayment)}
          </p>
          <p className="mt-2 text-[13px] text-paper/60">
            {termMonths} {termMonths === 1 ? "installment" : "installments"} · first due{" "}
            {formatDate(schedule[0]?.dueDate, "d MMM")}
          </p>

          <dl className="mt-8 space-y-2.5 border-t border-white/15 pt-5 text-[13px]">
            <Row label="Principal" value={kes(quote.amount)} />
            <Row label={`Interest (${formatBps(quote.rateBps)}/mo)`} value={kes(quote.interest)} />
            <Row label={`Service fee (${formatBps(quote.feeBps)})`} value={kes(quote.serviceFee)} />
            <div className="flex items-baseline justify-between border-t border-white/15 pt-3">
              <dt className="font-semibold text-paper">Total repayable</dt>
              <dd className="tnum font-display text-lg font-bold">{kes(quote.totalRepayable)}</dd>
            </div>
          </dl>

          {showSchedule && (
            <Collapsible className="mt-5">
              <CollapsibleTrigger className="group flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-paper/60 hover:text-paper">
                Repayment schedule
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ul className="mt-3 max-h-44 space-y-1 overflow-y-auto scroll-slim pr-1 text-[12px]">
                  {schedule.map((row) => (
                    <li key={row.no} className="flex items-center justify-between rounded-md bg-white/[0.06] px-2.5 py-1.5">
                      <span className="text-paper/60">
                        {row.no}. {formatDate(row.dueDate, "d MMM yyyy")}
                      </span>
                      <span className="tnum font-mono text-[11.5px]">{kes(row.amount)}</span>
                    </li>
                  ))}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>

        <div className="relative mt-8">
          {onApply ? (
            <Button
              onClick={() => onApply({ productId, amount, termMonths })}
              className="w-full rounded-full bg-brand py-6 text-[15px] font-semibold hover:bg-brand-deep"
            >
              Apply for this loan <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          ) : (
            <Button asChild className="w-full rounded-full bg-brand py-6 text-[15px] font-semibold hover:bg-brand-deep">
              <Link href={applyHref}>
                Apply for this loan <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          )}
          <p className="mt-3 text-center font-mono text-[9.5px] uppercase tracking-[0.12em] text-paper/40">
            Indicative quote · final terms confirmed at approval
          </p>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-paper/60">{label}</dt>
      <dd className="tnum text-paper/90">{value}</dd>
    </div>
  );
}
