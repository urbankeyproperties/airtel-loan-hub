import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, Loader2, Phone, User, Wallet } from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  formatAmount,
  loanApplicationSchema,
  REPAYMENT_OPTIONS,
} from "@shared/loan";

export type LoanReceipt = {
  reference: string;
  fullName: string;
  phone: string;
  amount: number;
  repaymentMonths: number;
};

type FieldName = "fullName" | "phone" | "amount" | "repaymentMonths";
type FormValues = Record<FieldName, string>;
type FormErrors = Partial<Record<FieldName, string>>;

const INITIAL_VALUES: FormValues = {
  fullName: "",
  phone: "",
  amount: "",
  repaymentMonths: "12",
};

const inputBase =
  "h-[52px] w-full rounded-2xl border bg-[#FFFCFA] text-[15px] text-[#241512] placeholder:text-[#A18C82] transition outline-none focus:ring-4";
const inputOk =
  "border-[#E8D9D0] hover:border-[#D9C3B7] focus:border-[#E40000] focus:ring-[#E40000]/10";
const inputBad =
  "border-[#C81E1E] bg-[#FFF7F6] focus:border-[#C81E1E] focus:ring-[#C81E1E]/10";

function FieldLabel({
  step,
  htmlFor,
  children,
}: {
  step: string;
  htmlFor: string;
  children: string;
}) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-[#241512]">
        {children}
      </label>
      <span className="font-mono text-[10px] tracking-[0.22em] text-[#B8A49A]">{step}</span>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-[12.5px] text-[#B42318]">
      <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export default function LoanApplicationForm({
  onSubmitted,
}: {
  onSubmitted: (receipt: LoanReceipt) => void;
}) {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});

  const submit = trpc.loans.submit.useMutation({
    onSuccess: ({ reference }, variables) => {
      onSubmitted({
        reference,
        fullName: variables.fullName,
        phone: variables.phone,
        amount: Number(variables.amount),
        repaymentMonths: Number(variables.repaymentMonths),
      });
    },
  });

  const update = (field: FieldName, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
    if (submit.isError) submit.reset();
  };

  const handleAmount = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 9);
    update("amount", digits);
  };

  const handlePhone = (raw: string) => {
    update("phone", raw.replace(/[^\d+\s()-]/g, "").slice(0, 24));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = loanApplicationSchema.safeParse(values);

    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as FieldName;
        if (!nextErrors[field]) nextErrors[field] = issue.message;
      }
      setErrors(nextErrors);
      const firstField = (Object.keys(nextErrors) as FieldName[])[0];
      document.getElementById(`field-${firstField}`)?.focus();
      return;
    }

    setErrors({});
    submit.mutate(parsed.data);
  };

  const selectedMonths = Number(values.repaymentMonths);
  const amountNumber = Number(values.amount);
  const showSummary =
    Number.isInteger(amountNumber) && amountNumber > 0 && selectedMonths > 0;
  const submitErrorMessage =
    submit.error?.data?.code === "TOO_MANY_REQUESTS"
      ? "Too many applications from this connection. Please try again in a few minutes."
      : "We could not submit your application right now. Please check your details and try again.";

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-[#E40000]" />
          <p className="font-mono text-[10.5px] font-medium tracking-[0.22em] text-[#8A6F63]">
            LOAN APPLICATION
          </p>
        </div>
        <h2 className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] text-[#1E1412] sm:text-[30px]">
          Start with the essentials.
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#7A655B]">
          Four details, one minute. A real person reviews every request.
        </p>
      </div>

      <div className="space-y-5">
        <div>
          <FieldLabel step="01" htmlFor="field-fullName">
            Full name
          </FieldLabel>
          <div className="relative">
            <User
              className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[#B29C91]"
              aria-hidden="true"
            />
            <input
              id="field-fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="e.g. Amina Njeri"
              value={values.fullName}
              onChange={(event) => update("fullName", event.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? "error-fullName" : undefined}
              className={`${inputBase} ${errors.fullName ? inputBad : inputOk} pr-4 pl-11`}
            />
          </div>
          <FieldError id="error-fullName" message={errors.fullName} />
        </div>

        <div>
          <FieldLabel step="02" htmlFor="field-phone">
            Phone number
          </FieldLabel>
          <div className="relative">
            <Phone
              className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[#B29C91]"
              aria-hidden="true"
            />
            <input
              id="field-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g. 0712 345 678"
              value={values.phone}
              onChange={(event) => handlePhone(event.target.value)}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "error-phone" : "hint-phone"}
              className={`${inputBase} ${errors.phone ? inputBad : inputOk} pr-4 pl-11`}
            />
          </div>
          {errors.phone ? (
            <FieldError id="error-phone" message={errors.phone} />
          ) : (
            <p id="hint-phone" className="mt-2 text-[12px] text-[#9A8579]">
              Include your country code if you are applying from abroad.
            </p>
          )}
        </div>

        <div>
          <FieldLabel step="03" htmlFor="field-amount">
            Loan amount
          </FieldLabel>
          <div className="relative">
            <Wallet
              className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[#B29C91]"
              aria-hidden="true"
            />
            <input
              id="field-amount"
              name="amount"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 50,000"
              value={formatAmount(values.amount)}
              onChange={(event) => handleAmount(event.target.value)}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? "error-amount" : "hint-amount"}
              className={`${inputBase} ${errors.amount ? inputBad : inputOk} pr-24 pl-11 font-medium tabular-nums`}
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[11px] font-medium tracking-[0.08em] text-[#A18C82]">
              LOCAL CURRENCY
            </span>
          </div>
          {errors.amount ? (
            <FieldError id="error-amount" message={errors.amount} />
          ) : (
            <p id="hint-amount" className="mt-2 text-[12px] text-[#9A8579]">
              Enter the amount you would like to borrow.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="mb-2 flex w-full items-baseline justify-between gap-3">
            <span className="text-[13px] font-semibold text-[#241512]">Repayment period</span>
            <span className="font-mono text-[10px] tracking-[0.22em] text-[#B8A49A]">04</span>
          </legend>
          <div
            role="radiogroup"
            aria-label="Repayment period"
            aria-describedby={errors.repaymentMonths ? "error-repayment" : undefined}
            className="grid grid-cols-3 gap-2"
          >
            {REPAYMENT_OPTIONS.map((months) => {
              const active = values.repaymentMonths === String(months);
              return (
                <button
                  key={months}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => update("repaymentMonths", String(months))}
                  className={`h-[50px] rounded-xl border text-[14px] font-medium transition focus-visible:ring-4 focus-visible:ring-[#E40000]/15 focus-visible:outline-none ${
                    active
                      ? "border-[#E40000] bg-[#E40000] text-white shadow-[0_10px_22px_-12px_rgba(228,0,0,0.9)]"
                      : "border-[#E8D9D0] bg-[#FFFCFA] text-[#5C463C] hover:border-[#D9C3B7] hover:bg-[#FFF6F0]"
                  }`}
                >
                  {months} months
                </button>
              );
            })}
          </div>
          <FieldError id="error-repayment" message={errors.repaymentMonths} />
        </fieldset>
      </div>

      {showSummary && (
        <div className="rounded-2xl border border-[#F1DCD2] bg-[#FFF6F0] px-4 py-3.5">
          <p className="text-[12px] leading-relaxed text-[#7A5A4A]">
            You are applying for{" "}
            <span className="font-semibold text-[#1E1412] tabular-nums">
              {formatAmount(amountNumber)}
            </span>{" "}
            over{" "}
            <span className="font-semibold text-[#1E1412]">{selectedMonths} months</span>. Final
            terms are confirmed after your request is reviewed.
          </p>
        </div>
      )}

      {submit.isError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#F3C8C4] bg-[#FFF5F4] px-4 py-3 text-[13px] leading-relaxed text-[#9B2C25]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{submitErrorMessage}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submit.isPending}
        className="group flex h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#E40000] px-5 text-[15px] font-semibold text-white shadow-[0_18px_30px_-16px_rgba(228,0,0,0.85)] transition hover:bg-[#C60000] focus-visible:ring-4 focus-visible:ring-[#E40000]/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70"
      >
        {submit.isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Submitting application…
          </>
        ) : (
          <>
            Submit application
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </>
        )}
      </button>

      <p className="text-center text-[11.5px] leading-relaxed text-[#9A8579]">
        By submitting, you agree to be contacted about this application. Your details are used only
        to review your request.
      </p>
    </form>
  );
}
