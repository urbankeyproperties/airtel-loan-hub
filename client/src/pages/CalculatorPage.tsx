import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { Calculator } from "@/components/Calculator";
import { Reveal } from "@/components/Reveal";
import { PRODUCTS, formatBps } from "@shared/loan";
import { kes } from "@/lib/format";

export default function CalculatorPage() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main>
        <section className="border-b border-ink/10 bg-sand/40">
          <div className="container grid gap-8 py-12 lg:grid-cols-[1fr_0.8fr] lg:items-end lg:py-16">
            <div>
              <p className="eyebrow text-brand">Repayment calculator</p>
              <h1 className="mt-3 font-display text-[38px] font-bold leading-[1] tracking-[-0.045em] sm:text-[52px]">
                Price the loan before you take it.
              </h1>
            </div>
            <p className="text-[14.5px] leading-relaxed text-muted-foreground">
              Every tier uses a flat monthly rate and a one-off service fee. What the panel on the
              right shows is exactly what you repay — no arrangement, insurance or early-settlement
              charges.
            </p>
          </div>
        </section>

        <section className="container py-12">
          <Calculator />
        </section>

        <section className="container pb-20">
          <Reveal>
            <div className="grid gap-5 md:grid-cols-3">
              {PRODUCTS.map((product) => (
                <div key={product.id} className="rounded-xl border border-ink/15 bg-white p-5">
                  <p className="eyebrow text-muted-foreground">{product.name}</p>
                  <p className="mt-2 font-display text-2xl font-bold tracking-tight">
                    {formatBps(product.rateBps)}
                    <span className="ml-1 text-sm font-medium text-muted-foreground">per month</span>
                  </p>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">
                    {kes(product.minAmount)} – {kes(product.maxAmount)} · {product.terms.join(", ")} months
                  </p>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink/70">
                    Example: {kes(product.minAmount)} over {product.terms[0]} month
                    {product.terms[0] > 1 ? "s" : ""} costs{" "}
                    {kes(
                      Math.round(
                        product.minAmount * (1 + (product.rateBps * product.terms[0]) / 10_000 + product.feeBps / 10_000),
                      ),
                    )}{" "}
                    in total.
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
