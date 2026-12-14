import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import ApplicationReceipt from "@/components/loan/ApplicationReceipt";
import LoanApplicationForm, { type LoanReceipt } from "@/components/loan/LoanApplicationForm";

const STEPS = [
  {
    number: "01",
    title: "Share four details",
    copy: "Your name, phone, the amount you need and how long you need to repay.",
  },
  {
    number: "02",
    title: "We review your request",
    copy: "A member of our credit team looks at your application personally.",
  },
  {
    number: "03",
    title: "Hear back from us",
    copy: "We contact you on the number you provide with the next step.",
  },
];

function BrandPanel() {
  return (
    <aside className="relative isolate overflow-hidden bg-[#E40000] px-6 pt-8 pb-10 text-white sm:px-10 sm:pt-10 lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_100%_0%,#FF3B30_0%,#E40000_46%,#B80000_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full border border-white/10 sm:-top-52 sm:-right-52 sm:size-[720px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-[360px] rounded-full border border-white/15 sm:-top-32 sm:-right-32 sm:size-[500px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-14 bottom-24 size-24 rounded-full border border-white/10"
      />

      <div className="relative">
        <div className="flex items-center gap-3">
          <span className="font-display text-[30px] leading-none font-bold tracking-[-0.045em] lowercase">
            airtel
          </span>
          <span className="h-5 w-px bg-white/35" aria-hidden="true" />
          <span className="rounded-full border border-white/30 px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-white/90">
            LOAN HUB
          </span>
        </div>

        <div className="mt-8 max-w-[440px] sm:mt-12 lg:mt-16">
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-white/65">
            BORROW WITH CLARITY
          </p>
          <h1 className="mt-4 font-display text-[34px] leading-[1.06] font-semibold tracking-[-0.03em] text-balance sm:text-[44px] lg:text-[50px]">
            A loan that moves at your pace.
          </h1>
          <p className="mt-4 max-w-[380px] text-[14px] leading-relaxed text-white/80 sm:text-[15px]">
            Tell us what you need. We will review your request and get back to you with clear,
            straightforward next steps.
          </p>
        </div>
      </div>

      <ol className="relative mt-10 hidden space-y-0 sm:mt-12 sm:block lg:mt-0">
        {STEPS.map((step) => (
          <li
            key={step.number}
            className="grid grid-cols-[40px_1fr] gap-3 border-t border-white/15 py-4 first:border-t-0 first:pt-0"
          >
            <span className="pt-0.5 font-mono text-[11px] text-white/55">{step.number}</span>
            <div>
              <p className="text-[13.5px] font-semibold text-white">{step.title}</p>
              <p className="mt-1 max-w-[360px] text-[12.5px] leading-relaxed text-white/65">
                {step.copy}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="relative mt-8 flex items-center gap-2 text-[11.5px] text-white/65 sm:mt-10 lg:mt-0">
        <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
        Your details are used only to review this application.
      </p>
    </aside>
  );
}

export default function Home() {
  const [receipt, setReceipt] = useState<LoanReceipt | null>(null);

  return (
    <div className="min-h-screen bg-[#FAF3EC] text-[#1E1412]">
      <div className="mx-auto grid min-h-screen max-w-[1500px] lg:grid-cols-[0.92fr_1.08fr]">
        <BrandPanel />

        <main className="flex items-center justify-center px-4 py-8 sm:px-8 sm:py-12 lg:px-12">
          <div className="w-full max-w-[560px]">
            <div className="animate-rise rounded-[28px] border border-white bg-white p-6 shadow-[0_40px_90px_-55px_rgba(74,31,15,0.55)] sm:p-9">
              {receipt ? (
                <ApplicationReceipt receipt={receipt} onReset={() => setReceipt(null)} />
              ) : (
                <LoanApplicationForm onSubmitted={setReceipt} />
              )}
            </div>
            <p className="mt-4 text-center text-[11.5px] text-[#A18C82]">
              Airtel Loan Hub · Applications reviewed by our credit team
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
