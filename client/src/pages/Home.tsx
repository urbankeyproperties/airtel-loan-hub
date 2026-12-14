import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Clock3,
  Fingerprint,
  Headphones,
  Lock,
  Quote,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ProductCard } from "@/components/ProductCard";
import { Calculator } from "@/components/Calculator";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PRODUCTS } from "@shared/loan";
import { AGENT_IMAGE, HERO_IMAGE } from "@/lib/assets";
import { kes } from "@/lib/format";

const TICKER = [
  "Loans from KES 500",
  "No collateral",
  "Decision in minutes",
  "Repay from your wallet",
  "24/7 applications",
  "Licensed digital credit",
];

export default function Home() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main>
        <Hero />
        <Ticker />
        <Products />
        <CalculatorSection />
        <HowItWorks />
        <EligibilityBand />
        <Trust />
        <Testimonials />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-ink text-paper">
      <div className="absolute inset-0 red-glow" />
      <div className="absolute inset-0 grid-paper opacity-[0.07]" />
      <div className="container relative grid gap-14 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-paper/70">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            Airtel Money · Digital credit
          </span>

          <h1 className="mt-7 font-display text-[44px] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-[60px] lg:text-[68px]">
            Borrow what you need.
            <br />
            <span className="text-brand">Repay at your pace.</span>
          </h1>

          <p className="mt-6 max-w-xl text-[15.5px] leading-relaxed text-paper/70 sm:text-[17px]">
            Instant Airtel Money loans from KES 500 to KES 500,000. Check your limit in seconds,
            apply in minutes, and repay straight from your wallet — no collateral, no paperwork queues.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              className="rounded-full bg-brand px-7 py-6 text-[15px] font-semibold hover:bg-brand-deep"
            >
              <Link href="/eligibility">
                Check your limit <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/25 bg-transparent px-7 py-6 text-[15px] font-semibold text-paper hover:bg-white/10 hover:text-paper"
            >
              <a href="#calculator">Calculate repayment</a>
            </Button>
          </div>

          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-white/15 pt-6">
            {[
              { value: "2.4M", label: "Customers" },
              { value: "KES 18B", label: "Disbursed" },
              { value: "Under 3 min", label: "Typical decision" },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="font-display text-xl font-bold tracking-tight sm:text-2xl">{stat.value}</dt>
                <dd className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-paper/45">
                  {stat.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="relative overflow-hidden rounded-[26px] border border-white/15">
            <img
              src={HERO_IMAGE}
              alt="A shop owner in Nairobi checking her Airtel Money limit on her phone"
              className="h-[420px] w-full object-cover sm:h-[500px]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/5 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-5">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper/60">Applicant</p>
                <p className="font-display text-base font-semibold">Amina N. · Gikomba</p>
              </div>
              <span className="rounded-full bg-brand px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em]">
                Approved
              </span>
            </div>
          </div>

          <div className="absolute -left-4 top-6 w-[210px] -rotate-2 rounded-xl border border-ink bg-white p-4 text-ink shadow-[6px_6px_0_0_rgba(0,0,0,0.45)] sm:-left-10">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
              Credit limit
            </p>
            <p className="mt-1 font-display text-2xl font-bold tracking-tight">{kes(45_000)}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-mono text-[9.5px] text-muted-foreground">AL-7K2M9QX4</span>
              <BadgeCheck className="h-4 w-4 text-[#0F7A4F]" />
            </div>
          </div>

          <div className="absolute -right-3 bottom-16 w-[230px] rotate-2 rounded-xl border border-white/15 bg-ink/95 p-4 text-paper backdrop-blur sm:-right-8">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper/50">Next repayment</p>
            <p className="mt-1 font-display text-xl font-bold tracking-tight">{kes(4_350)}</p>
            <p className="mt-0.5 text-[11px] text-paper/50">Due 12 Jan · Airtel Money</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-1/2 rounded-full bg-brand" />
            </div>
            <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-paper/40">3 of 6 paid</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Ticker() {
  return (
    <div className="overflow-hidden border-y border-ink bg-brand py-3 text-white">
      <div className="marquee-track flex w-max gap-10 whitespace-nowrap">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex gap-10" aria-hidden={copy === 1}>
            {TICKER.map((item) => (
              <span key={item} className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em]">
                <span className="h-1 w-1 rounded-full bg-white/70" />
                {item}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Products() {
  return (
    <section id="products" className="container scroll-mt-24 py-20">
      <Reveal>
        <div className="flex flex-col gap-6 border-b border-ink/15 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-brand">01 — Products</p>
            <h2 className="mt-3 max-w-2xl font-display text-[34px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[46px]">
              Three ways to borrow. One wallet to repay from.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Every tier is priced up front: a flat monthly rate and a one-off service fee. Pick the
            size and term that matches what the money is for.
          </p>
        </div>
      </Reveal>

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {PRODUCTS.map((product, index) => (
          <Reveal key={product.id} delay={index * 80}>
            <ProductCard product={product} index={index} featured={product.id === "flex"} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function CalculatorSection() {
  return (
    <section id="calculator" className="scroll-mt-24 border-y border-ink/10 bg-sand/50 py-20">
      <div className="container">
        <Reveal>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-brand">02 — Calculator</p>
              <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[46px]">
                See the whole cost before you apply.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Move the amount and term — the monthly installment, interest and total update as you go.
            </p>
          </div>
        </Reveal>
        <Reveal className="mt-10">
          <Calculator />
        </Reveal>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      title: "Check your limit",
      body: "Enter your Airtel Money number. We read your wallet activity — not a stack of paperwork — and show the limit you already qualify for.",
      icon: Smartphone,
    },
    {
      title: "Apply in minutes",
      body: "Confirm your details, tell us what the money is for, and attach your national ID and a selfie.",
      icon: Fingerprint,
    },
    {
      title: "Get a decision",
      body: "Analysts review the same day and most decisions land in under three minutes. You are alerted at every stage.",
      icon: Clock3,
    },
    {
      title: "Repay from your wallet",
      body: "Installments are scheduled against your Airtel Money balance. Settle early whenever you like — no penalty.",
      icon: Wallet,
    },
  ];

  return (
    <section id="how" className="container scroll-mt-24 py-20">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <Reveal>
          <div className="relative">
            <div className="overflow-hidden rounded-2xl border border-ink/15">
              <img
                src={AGENT_IMAGE}
                alt="An Airtel Money agent serving a customer at a Nairobi kiosk"
                className="h-[360px] w-full object-cover sm:h-[440px]"
              />
            </div>
            <div className="absolute -bottom-6 left-5 right-5 rounded-xl border border-ink bg-white p-4 shadow-[5px_5px_0_0_#0B0B0C] sm:left-8 sm:right-auto sm:w-[280px]">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                Agent network
              </p>
              <p className="mt-1 text-[13px] font-semibold leading-snug">
                240,000+ Airtel Money agents across Kenya — repay at the counter or on your phone.
              </p>
            </div>
          </div>
        </Reveal>

        <div className="pt-8 lg:pt-0">
          <Reveal>
            <p className="eyebrow text-brand">03 — How it works</p>
            <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[46px]">
              From phone to shilling in four steps.
            </h2>
          </Reveal>

          <div className="mt-10 divide-y divide-ink/10 border-y border-ink/10">
            {steps.map((step, index) => {
              const Icon = step.icon;
              return (
                <Reveal key={step.title} delay={index * 70}>
                  <div className="flex gap-5 py-6">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-white">
                      <Icon className="h-[18px] w-[18px] text-brand" />
                    </span>
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <h3 className="font-display text-lg font-semibold">{step.title}</h3>
                      </div>
                      <p className="mt-1.5 max-w-lg text-[14px] leading-relaxed text-muted-foreground">
                        {step.body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={120}>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button asChild className="rounded-full bg-ink px-6 py-5 text-sm font-semibold text-paper hover:bg-ink/85">
                <Link href="/apply">
                  Start an application <ArrowUpRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Link href="/track" className="text-sm font-semibold text-ink underline-offset-4 hover:underline">
                Already applied? Track it
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function EligibilityBand() {
  const [phone, setPhone] = useState("");
  const [, navigate] = useLocation();

  return (
    <section className="bg-brand text-white">
      <div className="container grid gap-8 py-14 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/70">60-second check</p>
          <h2 className="mt-3 max-w-xl font-display text-[30px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[40px]">
            Your limit is already waiting. Find out what it is.
          </h2>
          <p className="mt-3 max-w-lg text-[14.5px] leading-relaxed text-white/80">
            No forms, no queues, no impact on your credit file. Just your Airtel Money number.
          </p>
        </div>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            navigate(`/eligibility${phone ? `?phone=${encodeURIComponent(phone)}` : ""}`);
          }}
        >
          <label htmlFor="eligibility-phone" className="sr-only">
            Airtel Money number
          </label>
          <input
            id="eligibility-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="07XX XXX XXX"
            inputMode="tel"
            className="tnum h-14 w-full rounded-full border border-white/30 bg-white/10 px-5 text-[15px] text-white placeholder:text-white/50 focus:border-white focus:outline-none"
          />
          <Button
            type="submit"
            className="h-14 shrink-0 rounded-full bg-ink px-6 text-[14px] font-semibold text-white hover:bg-ink/85"
          >
            Check limit
          </Button>
        </form>
      </div>
    </section>
  );
}

function Trust() {
  const items = [
    {
      icon: Lock,
      title: "Your data stays yours",
      body: "KYC documents are encrypted at rest and shown only to the analyst handling your file, through short-lived links.",
    },
    {
      icon: ShieldCheck,
      title: "Priced before you sign",
      body: "Every quote shows interest, the service fee and the total repayable. The number in the calculator is the number on your contract.",
    },
    {
      icon: BadgeCheck,
      title: "Licensed digital credit",
      body: "Operated under a digital credit licence and the Data Protection Act. Disputes go to a real, named support desk.",
    },
    {
      icon: Headphones,
      title: "Support that answers",
      body: "Call 100 free from your Airtel line, seven days a week, and speak to someone who can see your file.",
    },
  ];

  return (
    <section id="trust" className="container scroll-mt-24 py-20">
      <Reveal>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-brand">04 — Trust</p>
            <h2 className="mt-3 max-w-2xl font-display text-[34px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[46px]">
              Lending you can explain to your family.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Borrowing should not need a translator. These are the four things we are strict about.
          </p>
        </div>
      </Reveal>

      <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-ink/15 bg-ink/15 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <Reveal key={item.title} delay={index * 60}>
              <div className="h-full bg-paper p-6">
                <Icon className="h-6 w-6 text-brand" />
                <h3 className="mt-5 font-display text-[17px] font-semibold leading-snug">{item.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function Testimonials() {
  const quotes = [
    {
      name: "Grace W.",
      role: "Grocer · Kiambu",
      product: "Airtel Plus",
      quote:
        "I restocked for the school term in one afternoon. The schedule told me exactly what left my wallet each month, so there were no surprises.",
    },
    {
      name: "Peter M.",
      role: "Boda rider · Nakuru",
      product: "Airtel Flex",
      quote:
        "The bike was in the shop by morning. I repaid over three months straight from Airtel Money — no queue, no forms.",
    },
    {
      name: "Brian O.",
      role: "Logistics · Kisumu",
      product: "Airtel Flex",
      quote:
        "I checked my limit at 9pm and had a decision the same night. That never happens with a bank.",
    },
  ];

  return (
    <section className="border-y border-ink/10 bg-sand/50 py-20">
      <div className="container">
        <Reveal>
          <p className="eyebrow text-brand">05 — Customers</p>
          <h2 className="mt-3 max-w-2xl font-display text-[34px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[46px]">
            Borrowed on a Tuesday. Back at work by Wednesday.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {quotes.map((item, index) => (
            <Reveal key={item.name} delay={index * 80}>
              <figure className="flex h-full flex-col justify-between rounded-2xl border border-ink/15 bg-white p-6">
                <div>
                  <Quote className="h-6 w-6 text-brand" />
                  <blockquote className="mt-4 text-[14.5px] leading-relaxed text-ink/85">
                    “{item.quote}”
                  </blockquote>
                </div>
                <figcaption className="mt-6 flex items-center justify-between border-t border-ink/10 pt-4">
                  <div>
                    <p className="font-display text-sm font-semibold">{item.name}</p>
                    <p className="text-[11.5px] text-muted-foreground">{item.role}</p>
                  </div>
                  <span className="rounded-full bg-paper px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                    {item.product}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const faqs = [
    {
      q: "Who can borrow from Airtel Loan Hub?",
      a: "Any Airtel Money customer aged 18 or older with a registered SIM and a national ID. Your limit is based on your wallet activity — deposits, airtime purchases and how long you have been on the network.",
    },
    {
      q: "How fast is the money in my wallet?",
      a: "Most applications are decided in under three minutes. Once an analyst marks your loan as disbursed, the amount lands in your Airtel Money wallet immediately.",
    },
    {
      q: "What does it cost?",
      a: "A flat monthly interest rate plus a one-off service fee, both shown in the calculator before you apply. Express is 6% a month, Flex 4.5%, Plus 2.9%. There are no application, processing or early-repayment fees.",
    },
    {
      q: "Can I repay early?",
      a: "Yes. Open your dashboard and settle the next installment whenever you like. Paying the whole balance early closes the loan and frees your limit immediately.",
    },
    {
      q: "What if I miss a repayment?",
      a: "Your loan becomes overdue, we notify you, and a late fee may apply. Repeated misses reduce your limit. If you are struggling, call 100 before the due date — we would rather restructure than chase.",
    },
    {
      q: "Which documents do I need?",
      a: "Your national ID (front and, optionally, back) and a selfie. Both are uploaded inside the application and stored privately.",
    },
  ];

  return (
    <section id="faq" className="container scroll-mt-24 py-20">
      <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
        <Reveal>
          <p className="eyebrow text-brand">06 — Questions</p>
          <h2 className="mt-3 font-display text-[34px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[46px]">
            Straight answers, before you sign anything.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Still unsure? Call 100 from your Airtel line — the desk can see your limit and walk you through the application.
          </p>
        </Reveal>
        <Reveal delay={80}>
          <Accordion type="single" collapsible className="border-t border-ink/15">
            {faqs.map((faq, index) => (
              <AccordionItem key={faq.q} value={`faq-${index}`} className="border-b border-ink/15">
                <AccordionTrigger className="py-5 text-left font-display text-[16px] font-semibold hover:no-underline">
                  {faq.q}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-[14px] leading-relaxed text-muted-foreground">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-ink text-paper">
      <div className="absolute inset-0 red-glow opacity-80" />
      <div className="container relative flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-paper/50">Ready when you are</p>
          <h2 className="mt-3 max-w-xl font-display text-[32px] font-bold leading-[1.03] tracking-[-0.04em] sm:text-[44px]">
            Your next stock order, school term or repair — funded today.
          </h2>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild className="rounded-full bg-brand px-7 py-6 text-[15px] font-semibold hover:bg-brand-deep">
            <Link href="/eligibility">
              Check your limit <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="rounded-full border-white/25 bg-transparent px-7 py-6 text-[15px] font-semibold text-paper hover:bg-white/10 hover:text-paper"
          >
            <Link href="/apply">Start an application</Link>
          </Button>
        </div>
      </div>
      <div className="relative border-t border-white/10 py-5">
        <div className="container flex flex-wrap items-center gap-x-8 gap-y-2 font-mono text-[10px] uppercase tracking-[0.14em] text-paper/40">
          <span className="flex items-center gap-1.5"><Banknote className="h-3 w-3" /> Disbursed to Airtel Money</span>
          <span className="flex items-center gap-1.5"><Lock className="h-3 w-3" /> 256-bit encrypted</span>
          <span className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> Licensed digital credit</span>
        </div>
      </div>
    </section>
  );
}
