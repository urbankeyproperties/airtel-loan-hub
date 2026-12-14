import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import { formatAmount } from "@shared/loan";
import type { LoanReceipt } from "./LoanApplicationForm";

type VerificationStep = "reference" | "code" | "verified";

const inputClass =
  "h-[56px] w-full rounded-2xl border border-[#E8D9D0] bg-[#FFFCFA] text-center font-mono text-[24px] tracking-[0.35em] text-[#241512] outline-none transition placeholder:text-[#C7B7AE] focus:border-[#E40000] focus:ring-4 focus:ring-[#E40000]/10";

export default function ApplicationReceipt({
  receipt,
  onReset,
}: {
  receipt: LoanReceipt;
  onReset: () => void;
}) {
  const [step, setStep] = useState<VerificationStep>("reference");
  const [referenceInput, setReferenceInput] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [error, setError] = useState("");

  const submitReference = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{4}$/.test(referenceInput)) {
      setError("Enter the 4-digit reference number shown above.");
      return;
    }
    if (referenceInput !== receipt.reference) {
      setError("That reference number does not match this application.");
      return;
    }
    setError("");
    setStep("code");
  };

  const submitCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(verificationCode)) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setError("");
    setStep("verified");
  };

  const handleReferenceChange = (value: string) => {
    setReferenceInput(value.replace(/\D/g, "").slice(0, 4));
    setError("");
  };

  const handleCodeChange = (value: string) => {
    setVerificationCode(value.replace(/\D/g, "").slice(0, 6));
    setError("");
  };

  if (step === "verified") {
    return (
      <div className="animate-rise">
        <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-[#E9F7EE] text-[#157F3D]">
          <CheckCircle2 className="size-7" strokeWidth={2.5} aria-hidden="true" />
        </div>
        <p className="font-mono text-[10.5px] font-medium tracking-[0.22em] text-[#8A6F63]">
          VERIFICATION COMPLETE
        </p>
        <h2 className="mt-2 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#1E1412] sm:text-[32px]">
          Your application is verified.
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-[#7A655B]">
          We have confirmed application <span className="font-semibold text-[#241512]">{receipt.reference}</span>.
          Our team will contact you on <span className="font-semibold text-[#241512]">{receipt.phone}</span> with the next step.
        </p>
        <div className="mt-7 rounded-2xl border border-[#EADCD3] bg-[#FFF6F0] px-5 py-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#157F3D]">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Identity check passed
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-[#7A5A4A]">
            Reference {receipt.reference} · {formatAmount(receipt.amount)} over {receipt.repaymentMonths} months
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="mt-6 flex h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1E1412] px-5 text-[14px] font-semibold text-white transition hover:bg-black focus-visible:ring-4 focus-visible:ring-black/15 focus-visible:outline-none"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Start another application
        </button>
      </div>
    );
  }

  const isReferenceStep = step === "reference";

  return (
    <div className="animate-rise">
      <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-[#E9F7EE] text-[#157F3D]">
        <Check className="size-7" strokeWidth={2.5} aria-hidden="true" />
      </div>
      <p className="font-mono text-[10.5px] font-medium tracking-[0.22em] text-[#8A6F63]">
        APPLICATION RECEIVED
      </p>
      <h2 className="mt-2 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#1E1412] sm:text-[32px]">
        {isReferenceStep ? "Confirm your reference." : "Enter your verification code."}
      </h2>
      <p className="mt-3 text-[14px] leading-relaxed text-[#7A655B]">
        {isReferenceStep
          ? "Your application has been received. Enter the 4-digit reference number below to continue to verification."
          : `Enter the 6-digit code sent to ${receipt.phone} to finish confirming your application.`}
      </p>

      <div className="mt-7 rounded-2xl border border-[#EADCD3] bg-[#FFF6F0] px-5 py-4 text-center">
        <p className="text-[10.5px] font-medium tracking-[0.16em] text-[#9A7A69]">YOUR REFERENCE NUMBER</p>
        <p className="mt-1 font-mono text-[30px] font-semibold tracking-[0.25em] text-[#1E1412]">{receipt.reference}</p>
        <p className="mt-1 text-[11.5px] text-[#9A8579]">Keep this number for your records.</p>
      </div>

      <form onSubmit={isReferenceStep ? submitReference : submitCode} className="mt-7 space-y-4" noValidate>
        <label
          htmlFor="verification-input"
          className="block text-center text-[13px] font-semibold text-[#241512]"
        >
          {isReferenceStep ? "Enter 4-digit reference number" : "Enter verification code"}
        </label>
        <input
          id="verification-input"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={isReferenceStep ? 4 : 6}
          placeholder={isReferenceStep ? "0000" : "000000"}
          value={isReferenceStep ? referenceInput : verificationCode}
          onChange={(event) =>
            isReferenceStep
              ? handleReferenceChange(event.target.value)
              : handleCodeChange(event.target.value)
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "verification-error" : undefined}
          className={inputClass}
        />
        {error && (
          <p id="verification-error" role="alert" className="text-center text-[12.5px] text-[#B42318]">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="group flex h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#E40000] px-5 text-[15px] font-semibold text-white shadow-[0_18px_30px_-16px_rgba(228,0,0,0.85)] transition hover:bg-[#C60000] focus-visible:ring-4 focus-visible:ring-[#E40000]/25 focus-visible:outline-none"
        >
          {isReferenceStep ? "Proceed to verification" : "Verify code"}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </button>
      </form>

      {!isReferenceStep && (
        <button
          type="button"
          onClick={() => {
            setStep("reference");
            setVerificationCode("");
            setError("");
          }}
          className="mx-auto mt-5 flex items-center gap-1.5 text-[12px] font-medium text-[#8A6F63] transition hover:text-[#241512]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to reference number
        </button>
      )}

      <p className="mt-6 text-center text-[11.5px] leading-relaxed text-[#9A8579]">
        Application details: {receipt.fullName} · {formatAmount(receipt.amount)} · {receipt.repaymentMonths} months
      </p>
    </div>
  );
}
