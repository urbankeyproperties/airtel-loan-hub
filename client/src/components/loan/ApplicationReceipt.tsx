import { Check, RotateCcw } from "lucide-react";
import { formatAmount } from "@shared/loan";
import type { LoanReceipt } from "./LoanApplicationForm";

export default function ApplicationReceipt({
  receipt,
  onReset,
}: {
  receipt: LoanReceipt;
  onReset: () => void;
}) {
  return (
    <div className="animate-rise">
      <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-[#E9F7EE] text-[#157F3D]">
        <Check className="size-7" strokeWidth={2.5} aria-hidden="true" />
      </div>

      <p className="font-mono text-[10.5px] font-medium tracking-[0.22em] text-[#8A6F63]">
        APPLICATION RECEIVED
      </p>
      <h2 className="mt-2 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#1E1412] sm:text-[32px]">
        You’re in the queue, {receipt.fullName.split(" ")[0]}.
      </h2>
      <p className="mt-3 text-[14px] leading-relaxed text-[#7A655B]">
        Our team will review your request and reach you on{" "}
        <span className="font-semibold text-[#241512]">{receipt.phone}</span>. Keep your reference
        handy.
      </p>

      <div className="mt-7 overflow-hidden rounded-2xl border border-[#EADCD3] bg-[#FFFCFA]">
        <div className="flex items-center justify-between gap-4 border-b border-dashed border-[#EADCD3] bg-[#FFF6F0] px-5 py-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#9A7A69]">
              REFERENCE
            </p>
            <p className="mt-1 font-mono text-[17px] font-semibold tracking-wide text-[#1E1412]">
              {receipt.reference}
            </p>
          </div>
          <span className="rounded-full bg-[#1E1412] px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-white">
            RECEIVED
          </span>
        </div>

        <dl className="divide-y divide-[#F1E6DF] px-5">
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-[13px] text-[#8A7367]">Applicant</dt>
            <dd className="text-right text-[13.5px] font-medium text-[#241512]">
              {receipt.fullName}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-[13px] text-[#8A7367]">Loan amount</dt>
            <dd className="text-right text-[13.5px] font-medium text-[#241512] tabular-nums">
              {formatAmount(receipt.amount)}{" "}
              <span className="text-[11px] font-normal text-[#A18C82]">local currency</span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-[13px] text-[#8A7367]">Repayment period</dt>
            <dd className="text-right text-[13.5px] font-medium text-[#241512]">
              {receipt.repaymentMonths} months
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          onClick={onReset}
          className="flex h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#1E1412] px-5 text-[14px] font-semibold text-white transition hover:bg-black focus-visible:ring-4 focus-visible:ring-black/15 focus-visible:outline-none"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Start another application
        </button>
        <p className="text-center text-[12px] leading-relaxed text-[#9A8579]">
          We will contact you if we need anything else. No further action is needed right now.
        </p>
      </div>
    </div>
  );
}
