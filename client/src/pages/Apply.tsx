import { useEffect, useMemo, useRef, useState } from "react";
import { useSearch } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  PRODUCTS,
  PRODUCT_MAP,
  quoteLoan,
  validateLoanRequest,
  formatBps,
  type ProductId,
} from "@shared/loan";
import { kes, formatDate, fileSize } from "@/lib/format";
import { cn } from "@/lib/utils";

type DocKind = "national_id_front" | "national_id_back" | "selfie";

type UploadedDoc = {
  kind: DocKind;
  fileName: string;
  mimeType: string;
  size: number;
  dataUrl: string;
};

type FormState = {
  phone: string;
  fullName: string;
  nationalId: string;
  dateOfBirth: string;
  county: string;
  employmentStatus:
    | "employed"
    | "self_employed"
    | "business_owner"
    | "student"
    | "unemployed";
  employer: string;
  monthlyIncome: string;
  existingObligations: string;
  productId: ProductId;
  amount: number;
  termMonths: number;
  purpose: string;
  documents: UploadedDoc[];
  declaration: boolean;
};

const STEPS = [
  { title: "Your details", hint: "As written on your ID" },
  { title: "Income", hint: "What you earn and owe" },
  { title: "The loan", hint: "Amount and term" },
  { title: "Documents", hint: "ID and a selfie" },
  { title: "Review", hint: "Check and submit" },
];

const COUNTIES = [
  "Baringo",
  "Bomet",
  "Bungoma",
  "Busia",
  "Elgeyo-Marakwet",
  "Embu",
  "Garissa",
  "Homa Bay",
  "Isiolo",
  "Kajiado",
  "Kakamega",
  "Kericho",
  "Kiambu",
  "Kilifi",
  "Kirinyaga",
  "Kisii",
  "Kisumu",
  "Kitui",
  "Kwale",
  "Laikipia",
  "Lamu",
  "Machakos",
  "Makueni",
  "Mandera",
  "Marsabit",
  "Meru",
  "Migori",
  "Mombasa",
  "Murang'a",
  "Nairobi",
  "Nakuru",
  "Nandi",
  "Narok",
  "Nyamira",
  "Nyandarua",
  "Nyeri",
  "Samburu",
  "Siaya",
  "Taita-Taveta",
  "Tana River",
  "Tharaka-Nithi",
  "Trans Nzoia",
  "Turkana",
  "Uasin Gishu",
  "Vihiga",
  "Wajir",
  "West Pokot",
];

const EMPLOYMENT = [
  { value: "employed", label: "Employed" },
  { value: "self_employed", label: "Self-employed" },
  { value: "business_owner", label: "Business owner" },
  { value: "student", label: "Student" },
  { value: "unemployed", label: "Not working" },
] as const;

async function fileToDataUrl(
  file: File
): Promise<{ dataUrl: string; mimeType: string; size: number }> {
  if (file.type.startsWith("image/") && file.type !== "image/svg+xml") {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (context) {
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      bitmap.close?.();
      return {
        dataUrl,
        mimeType: "image/jpeg",
        size: Math.round(((dataUrl.length - 23) * 3) / 4),
      };
    }
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });
  return {
    dataUrl,
    mimeType: file.type || "application/octet-stream",
    size: file.size,
  };
}

export default function Apply() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialProduct: ProductId = (
    ["express", "flex", "plus"] as const
  ).includes(params.get("product") as ProductId)
    ? (params.get("product") as ProductId)
    : "flex";
  const initialAmount = Number(params.get("amount")) || 20_000;
  const initialTerm =
    Number(params.get("term")) || (PRODUCT_MAP[initialProduct].terms[1] ?? 3);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<
    "form" | "reference" | "waiting" | "otp" | "complete"
  >("form");
  const [error, setError] = useState<string | null>(null);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [enteredReference, setEnteredReference] = useState("");
  const [otp, setOtp] = useState("");
  const [form, setForm] = useState<FormState>({
    phone: "",
    fullName: "",
    nationalId: "",
    dateOfBirth: "",
    county: "",
    employmentStatus: "business_owner",
    employer: "",
    monthlyIncome: "",
    existingObligations: "0",
    productId: initialProduct,
    amount: Math.min(
      PRODUCT_MAP[initialProduct].maxAmount,
      Math.max(PRODUCT_MAP[initialProduct].minAmount, initialAmount)
    ),
    termMonths: PRODUCT_MAP[initialProduct].terms.includes(initialTerm)
      ? initialTerm
      : PRODUCT_MAP[initialProduct].terms[
          Math.min(2, PRODUCT_MAP[initialProduct].terms.length - 1)
        ],
    purpose: "",
    documents: [],
    declaration: false,
  });

  const product = PRODUCT_MAP[form.productId];
  const quote = useMemo(
    () => quoteLoan(form.productId, form.amount, form.termMonths),
    [form.productId, form.amount, form.termMonths]
  );
  const eligibility = trpc.loans.eligibility.useQuery(
    { phone: form.phone },
    { enabled: form.phone.replace(/\D/g, "").length >= 9, retry: false }
  );
  const creditLimit = eligibility.data?.profile.creditLimit ?? 500_000;

  const guestSubmit = trpc.loans.submitGuestApplication.useMutation({
    onSuccess: data => {
      setGuestToken(data.guestToken);
      setReferenceCode(data.referenceCode);
      setEnteredReference("");
      setPhase("reference");
      setError(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: mutationError => setError(mutationError.message),
  });
  const referenceSubmit = trpc.loans.submitReference.useMutation({
    onSuccess: () => {
      setPhase("waiting");
      setError(null);
    },
    onError: mutationError => setError(mutationError.message),
  });
  const otpSubmit = trpc.loans.submitGuestOtp.useMutation({
    onSuccess: () => {
      setPhase("waiting");
      setError(null);
      setOtp("");
    },
    onError: mutationError => setError(mutationError.message),
  });
  const statusQuery = trpc.loans.guestStatus.useQuery(
    { guestToken: guestToken ?? "" },
    {
      enabled: Boolean(guestToken),
      refetchInterval: guestToken ? 2_500 : false,
      retry: false,
    }
  );

  useEffect(() => {
    const state = statusQuery.data?.state;
    if (state === "awaiting_otp" || state === "otp_rejected") setPhase("otp");
    if (state === "approved" || state === "declined") setPhase("complete");
  }, [statusQuery.data?.state]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(current => ({ ...current, [key]: value }));

  if (phase !== "form") {
    const currentState = statusQuery.data?.state;
    const isApproved = currentState === "approved";
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader />
        <main className="container max-w-3xl py-12 sm:py-16">
          <div className="rounded-2xl border border-ink bg-white p-7 sm:p-10">
            <span
              className={cn(
                "flex h-14 w-14 items-center justify-center rounded-full",
                isApproved ? "bg-[#0F7A4F]/10" : "bg-brand/10"
              )}
            >
              {isApproved ? (
                <CheckCircle2 className="h-7 w-7 text-[#0F7A4F]" />
              ) : (
                <Lock className="h-6 w-6 text-brand" />
              )}
            </span>
            <p className="mt-6 eyebrow text-muted-foreground">
              {phase === "reference" ? "One last check" : "Application review"}
            </p>
            <h1 className="mt-2 font-display text-[32px] font-bold leading-tight tracking-[-0.04em]">
              {phase === "reference" && "Enter your 4-digit reference number."}
              {phase === "waiting" && "Your application is being reviewed."}
              {phase === "otp" && "Complete secure verification."}
              {phase === "complete" &&
                (isApproved
                  ? "Your application is approved."
                  : "Your application was not approved.")}
            </h1>
            <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-muted-foreground">
              {phase === "reference" && (
                <>
                  Enter{" "}
                  <span className="font-mono font-semibold text-ink">
                    {referenceCode}
                  </span>{" "}
                  below to send your application to the review team.
                </>
              )}
              {phase === "waiting" &&
                (currentState === "otp_review"
                  ? "Your verification was submitted securely. The review team will update this page."
                  : "The review team has been notified. Keep this page open for the next step.")}
              {phase === "otp" &&
                "Enter the verification code in this secure page. The code is never sent to Telegram or displayed to the review team."}
              {phase === "complete" &&
                (isApproved
                  ? "The team will contact you about the next disbursement step."
                  : "You can start a new application whenever your details change.")}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3 rounded-xl border border-ink/15 bg-paper/70 px-5 py-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Reference
              </span>
              <span className="font-mono text-xl font-bold tracking-[0.06em]">
                {referenceCode ?? statusQuery.data?.referenceCode ?? "—"}
              </span>
            </div>

            {phase === "reference" && (
              <form
                className="mt-7 max-w-sm"
                onSubmit={event => {
                  event.preventDefault();
                  if (!guestToken) return;
                  referenceSubmit.mutate({
                    guestToken,
                    referenceCode: enteredReference,
                  });
                }}
              >
                <label
                  htmlFor="reference-code"
                  className="eyebrow text-muted-foreground"
                >
                  4-digit reference number
                </label>
                <input
                  id="reference-code"
                  value={enteredReference}
                  onChange={event =>
                    setEnteredReference(
                      event.target.value.replace(/\D/g, "").slice(0, 4)
                    )
                  }
                  inputMode="numeric"
                  placeholder="0000"
                  className={cn(inputClass, "mt-2 font-mono tracking-[0.2em]")}
                />
                <Button
                  type="submit"
                  disabled={
                    referenceSubmit.isPending || enteredReference.length !== 4
                  }
                  className="mt-4 rounded-full bg-brand px-6 py-5 font-semibold hover:bg-brand-deep"
                >
                  {referenceSubmit.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Submit reference"
                  )}
                </Button>
              </form>
            )}

            {phase === "otp" && (
              <form
                className="mt-7 max-w-sm"
                onSubmit={event => {
                  event.preventDefault();
                  if (!guestToken) return;
                  otpSubmit.mutate({ guestToken, otp });
                }}
              >
                <label
                  htmlFor="guest-otp"
                  className="eyebrow text-muted-foreground"
                >
                  Verification code
                </label>
                <input
                  id="guest-otp"
                  value={otp}
                  onChange={event =>
                    setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))
                  }
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter code"
                  className={cn(inputClass, "mt-2 font-mono tracking-[0.2em]")}
                />
                <Button
                  type="submit"
                  disabled={otpSubmit.isPending || otp.length < 4}
                  className="mt-4 rounded-full bg-brand px-6 py-5 font-semibold hover:bg-brand-deep"
                >
                  {otpSubmit.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Submit verification"
                  )}
                </Button>
              </form>
            )}

            {error && (
              <p className="mt-5 rounded-lg border border-brand/25 bg-brand/[0.06] px-4 py-3 text-[13px] text-brand-deep">
                {error}
              </p>
            )}
            <p className="mt-8 text-[12px] leading-relaxed text-muted-foreground">
              You may close this page and return using the four-digit reference
              and your Airtel Money number.
            </p>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const validateStep = (index: number): string | null => {
    if (index === 0) {
      if (form.phone.replace(/\D/g, "").length < 9)
        return "Enter a valid Airtel Money number.";
      if (form.fullName.trim().length < 3)
        return "Enter your full name as it appears on your ID.";
      if (!/^\d{7,8}$/.test(form.nationalId.trim()))
        return "Enter a valid 7 or 8 digit national ID.";
      if (!form.dateOfBirth) return "Enter your date of birth.";
      const age =
        (Date.now() - new Date(form.dateOfBirth).getTime()) /
        (365.25 * 24 * 3600 * 1000);
      if (Number.isNaN(age) || age < 18)
        return "You must be at least 18 years old to borrow.";
      if (!form.county) return "Choose your county.";
    }
    if (index === 1) {
      if (!form.monthlyIncome || Number(form.monthlyIncome) < 1000)
        return "Enter your monthly income (at least KES 1,000).";
      if (Number(form.existingObligations) < 0)
        return "Existing obligations cannot be negative.";
    }
    if (index === 2) {
      const problem = validateLoanRequest(
        {
          productId: form.productId,
          amount: form.amount,
          termMonths: form.termMonths,
        },
        creditLimit
      );
      if (problem) return problem;
      if (form.purpose.trim().length < 3)
        return "Tell us briefly what the loan is for.";
    }
    if (index === 3) {
      const kinds = form.documents.map(doc => doc.kind);
      if (!kinds.includes("national_id_front"))
        return "Attach the front of your national ID.";
      if (!kinds.includes("selfie"))
        return "Attach a selfie so we can match you to your ID.";
    }
    if (index === 4 && !form.declaration)
      return "Please accept the declaration to submit.";
    return null;
  };

  const goNext = () => {
    const problem = validateStep(step);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setStep(current => Math.min(STEPS.length - 1, current + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    setError(null);
    setStep(current => Math.max(0, current - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = () => {
    const problem = validateStep(4);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    guestSubmit.mutate({
      phone: form.phone,
      productId: form.productId,
      amount: form.amount,
      termMonths: form.termMonths,
      purpose: form.purpose,
      fullName: form.fullName,
      nationalId: form.nationalId,
      dateOfBirth: form.dateOfBirth,
      county: form.county,
      employmentStatus: form.employmentStatus,
      employer: form.employer || undefined,
      monthlyIncome: Number(form.monthlyIncome),
      existingObligations: Number(form.existingObligations || 0),
      documents: form.documents.map(
        ({ kind, fileName, mimeType, size, dataUrl }) => ({
          kind,
          fileName,
          mimeType,
          size,
          dataUrl,
        })
      ),
    });
  };

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="container py-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-brand">Application</p>
            <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.04em] sm:text-[38px]">
              {STEPS[step].title}
            </h1>
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Step {step + 1} of {STEPS.length} · {STEPS[step].hint}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-5 gap-1.5">
          {STEPS.map((item, index) => (
            <div key={item.title}>
              <div
                className={cn(
                  "h-1.5 rounded-full transition-colors",
                  index < step
                    ? "bg-ink"
                    : index === step
                      ? "bg-brand"
                      : "bg-ink/12"
                )}
              />
              <p
                className={cn(
                  "mt-2 hidden text-[10px] font-semibold uppercase tracking-[0.08em] sm:block",
                  index <= step ? "text-ink" : "text-muted-foreground/60"
                )}
              >
                {item.title}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
          <div className="rounded-2xl border border-ink/15 bg-white p-5 sm:p-7">
            {step === 0 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Airtel Money number"
                  htmlFor="phone"
                  className="sm:col-span-2"
                >
                  <input
                    id="phone"
                    value={form.phone}
                    onChange={event =>
                      update(
                        "phone",
                        event.target.value.replace(/[^\d+ ]/g, "").slice(0, 20)
                      )
                    }
                    placeholder="07XX XXX XXX"
                    inputMode="tel"
                    className={cn(inputClass, "tnum")}
                  />
                </Field>
                <Field
                  label="Full name"
                  htmlFor="fullName"
                  className="sm:col-span-2"
                >
                  <input
                    id="fullName"
                    value={form.fullName}
                    onChange={event => update("fullName", event.target.value)}
                    placeholder="As written on your national ID"
                    className={inputClass}
                  />
                </Field>
                <Field label="National ID number" htmlFor="nationalId">
                  <input
                    id="nationalId"
                    value={form.nationalId}
                    onChange={event =>
                      update(
                        "nationalId",
                        event.target.value.replace(/\D/g, "").slice(0, 8)
                      )
                    }
                    placeholder="e.g. 28431907"
                    inputMode="numeric"
                    className={cn(inputClass, "tnum")}
                  />
                </Field>
                <Field label="Date of birth" htmlFor="dob">
                  <input
                    id="dob"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={event =>
                      update("dateOfBirth", event.target.value)
                    }
                    max={new Date().toISOString().slice(0, 10)}
                    className={inputClass}
                  />
                </Field>
                <Field
                  label="County"
                  htmlFor="county"
                  className="sm:col-span-2"
                >
                  <select
                    id="county"
                    value={form.county}
                    onChange={event => update("county", event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select your county</option>
                    {COUNTIES.map(county => (
                      <option key={county} value={county}>
                        {county}
                      </option>
                    ))}
                  </select>
                </Field>
                <p className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-paper/70 p-3 text-[12px] leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span>
                    Your details are checked against the ID you upload in step
                    4. This Airtel Money number stays attached to this
                    application.
                  </span>
                </p>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Employment status"
                  htmlFor="employment"
                  className="sm:col-span-2"
                >
                  <div className="flex flex-wrap gap-2">
                    {EMPLOYMENT.map(option => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => update("employmentStatus", option.value)}
                        className={cn(
                          "rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors",
                          form.employmentStatus === option.value
                            ? "border-ink bg-ink text-paper"
                            : "border-ink/20 text-ink/70 hover:border-ink/50"
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field
                  label="Employer or business"
                  htmlFor="employer"
                  className="sm:col-span-2"
                >
                  <input
                    id="employer"
                    value={form.employer}
                    onChange={event => update("employer", event.target.value)}
                    placeholder="e.g. Njeri Fabrics, Gikomba"
                    className={inputClass}
                  />
                </Field>
                <Field label="Monthly income (KES)" htmlFor="income">
                  <input
                    id="income"
                    value={form.monthlyIncome}
                    onChange={event =>
                      update(
                        "monthlyIncome",
                        event.target.value.replace(/\D/g, "")
                      )
                    }
                    placeholder="e.g. 45000"
                    inputMode="numeric"
                    className={cn(inputClass, "tnum")}
                  />
                </Field>
                <Field label="Monthly obligations (KES)" htmlFor="obligations">
                  <input
                    id="obligations"
                    value={form.existingObligations}
                    onChange={event =>
                      update(
                        "existingObligations",
                        event.target.value.replace(/\D/g, "")
                      )
                    }
                    placeholder="Existing loans, rent, SACCO"
                    inputMode="numeric"
                    className={cn(inputClass, "tnum")}
                  />
                </Field>
                <p className="sm:col-span-2 text-[12px] leading-relaxed text-muted-foreground">
                  Declared income is compared with your Airtel Money inflow.
                  Understating obligations slows the review — tell us the real
                  numbers.
                </p>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {PRODUCTS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        update("productId", item.id);
                        update(
                          "amount",
                          Math.min(
                            item.maxAmount,
                            Math.max(item.minAmount, form.amount)
                          )
                        );
                        if (!item.terms.includes(form.termMonths)) {
                          update(
                            "termMonths",
                            item.terms[Math.min(2, item.terms.length - 1)]
                          );
                        }
                      }}
                      className={cn(
                        "rounded-xl border p-4 text-left transition-colors",
                        form.productId === item.id
                          ? "border-ink bg-ink text-paper"
                          : "border-ink/15 hover:border-ink/40"
                      )}
                    >
                      <p className="font-display text-[15px] font-semibold">
                        {item.name.replace("Airtel ", "")}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-[11.5px]",
                          form.productId === item.id
                            ? "text-paper/60"
                            : "text-muted-foreground"
                        )}
                      >
                        {kes(item.minAmount)} – {kes(item.maxAmount)}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <Field label="Amount (KES)" htmlFor="amount">
                    <input
                      id="amount"
                      value={form.amount}
                      onChange={event =>
                        update(
                          "amount",
                          Number(event.target.value.replace(/\D/g, "")) || 0
                        )
                      }
                      onBlur={() =>
                        update(
                          "amount",
                          Math.min(
                            product.maxAmount,
                            Math.max(
                              product.minAmount,
                              Math.round(form.amount / product.step) *
                                product.step
                            )
                          )
                        )
                      }
                      inputMode="numeric"
                      className={cn(inputClass, "tnum")}
                    />
                  </Field>
                  <Field label="Term" htmlFor="term">
                    <select
                      id="term"
                      value={form.termMonths}
                      onChange={event =>
                        update("termMonths", Number(event.target.value))
                      }
                      className={inputClass}
                    >
                      {product.terms.map(term => (
                        <option key={term} value={term}>
                          {term} {term === 1 ? "month" : "months"}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="What is the loan for?"
                    htmlFor="purpose"
                    className="sm:col-span-2"
                  >
                    <input
                      id="purpose"
                      value={form.purpose}
                      onChange={event => update("purpose", event.target.value)}
                      placeholder="e.g. Restock the shop ahead of the school term"
                      maxLength={160}
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="mt-6 grid gap-3 rounded-xl bg-paper/70 p-4 sm:grid-cols-3">
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                      Monthly
                    </p>
                    <p className="tnum mt-1 font-display text-lg font-bold">
                      {kes(quote.monthlyPayment)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                      Interest + fee
                    </p>
                    <p className="tnum mt-1 font-display text-lg font-bold">
                      {kes(quote.interest + quote.serviceFee)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                      Total repayable
                    </p>
                    <p className="tnum mt-1 font-display text-lg font-bold">
                      {kes(quote.totalRepayable)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[11.5px] text-muted-foreground">
                  Your estimated current limit is {kes(creditLimit)}.{" "}
                  {formatBps(quote.rateBps)} flat monthly interest,{" "}
                  {formatBps(quote.feeBps)} service fee.
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Photograph the front of your national ID and take a clear
                  selfie. Files are compressed before upload and stored
                  privately; only the analyst on your file can open them.
                </p>
                <UploadSlot
                  kind="national_id_front"
                  title="National ID — front"
                  hint="Required · JPG, PNG or PDF"
                  required
                  documents={form.documents}
                  onChange={docs => update("documents", docs)}
                />
                <UploadSlot
                  kind="national_id_back"
                  title="National ID — back"
                  hint="Optional"
                  documents={form.documents}
                  onChange={docs => update("documents", docs)}
                />
                <UploadSlot
                  kind="selfie"
                  title="Selfie"
                  hint="Required · face clearly visible"
                  required
                  icon={<Camera className="h-5 w-5" />}
                  documents={form.documents}
                  onChange={docs => update("documents", docs)}
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Summary label="Applicant" value={form.fullName} />
                  <Summary label="National ID" value={form.nationalId} mono />
                  <Summary
                    label="Date of birth"
                    value={formatDate(form.dateOfBirth, "d MMM yyyy")}
                  />
                  <Summary label="County" value={form.county} />
                  <Summary
                    label="Employment"
                    value={
                      EMPLOYMENT.find(
                        item => item.value === form.employmentStatus
                      )?.label ?? ""
                    }
                  />
                  <Summary
                    label="Monthly income"
                    value={kes(Number(form.monthlyIncome))}
                  />
                  <Summary
                    label="Obligations"
                    value={kes(Number(form.existingObligations || 0))}
                  />
                  <Summary label="Product" value={product.name} />
                  <Summary label="Amount" value={kes(quote.amount)} />
                  <Summary label="Term" value={`${quote.termMonths} months`} />
                  <Summary
                    label="Monthly repayment"
                    value={kes(quote.monthlyPayment)}
                  />
                  <Summary
                    label="Total repayable"
                    value={kes(quote.totalRepayable)}
                  />
                  <Summary
                    label="Purpose"
                    value={form.purpose}
                    className="sm:col-span-2"
                  />
                  <Summary
                    label="Documents"
                    value={
                      form.documents.map(doc => doc.fileName).join(" · ") ||
                      "None"
                    }
                    className="sm:col-span-2"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink/15 bg-paper/60 p-4">
                  <input
                    type="checkbox"
                    checked={form.declaration}
                    onChange={event =>
                      update("declaration", event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 accent-[#E40000]"
                  />
                  <span className="text-[12.5px] leading-relaxed text-ink/80">
                    I confirm the details above are true, that the documents are
                    mine, and I accept the loan terms, interest of{" "}
                    {formatBps(quote.rateBps)} per month, the{" "}
                    {formatBps(quote.feeBps)} service fee and the total
                    repayable of {kes(quote.totalRepayable)}. I authorise Airtel
                    Loan Hub to verify my Airtel Money activity.
                  </span>
                </label>
              </div>
            )}

            {error && (
              <p className="mt-5 rounded-lg border border-brand/25 bg-brand/[0.06] px-4 py-3 text-[13px] text-brand-deep">
                {error}
              </p>
            )}

            <div className="mt-7 flex items-center justify-between gap-3 border-t border-ink/10 pt-5">
              <button
                type="button"
                onClick={goBack}
                disabled={step === 0}
                className="flex items-center gap-1.5 text-[13px] font-semibold text-ink/70 disabled:opacity-30"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>

              {step < STEPS.length - 1 ? (
                <Button
                  onClick={goNext}
                  className="rounded-full bg-brand px-6 py-5 text-[14px] font-semibold hover:bg-brand-deep"
                >
                  Continue <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={submit}
                  disabled={guestSubmit.isPending}
                  className="rounded-full bg-brand px-6 py-5 text-[14px] font-semibold hover:bg-brand-deep"
                >
                  {guestSubmit.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Submit application"
                  )}
                </Button>
              )}
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-ink p-5 text-paper">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper/45">
                Your quote
              </p>
              <p className="mt-2 font-display text-[32px] font-bold leading-none tracking-[-0.04em]">
                {kes(quote.monthlyPayment)}
                <span className="ml-1 text-[12px] font-medium text-paper/50">
                  /mo
                </span>
              </p>
              <div className="mt-4 space-y-1.5 border-t border-white/15 pt-3 text-[12px] text-paper/65">
                <div className="flex justify-between">
                  <span>Principal</span>
                  <span className="tnum">{kes(quote.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Interest</span>
                  <span className="tnum">{kes(quote.interest)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Service fee</span>
                  <span className="tnum">{kes(quote.serviceFee)}</span>
                </div>
                <div className="flex justify-between border-t border-white/15 pt-2 font-semibold text-paper">
                  <span>Total</span>
                  <span className="tnum">{kes(quote.totalRepayable)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-ink/15 bg-white p-5">
              <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                <Lock className="h-3 w-3" /> What happens next
              </p>
              <ol className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-ink/75">
                <li className="flex gap-2">
                  <span className="font-mono text-brand">01</span> Analyst
                  reviews your wallet activity and documents.
                </li>
                <li className="flex gap-2">
                  <span className="font-mono text-brand">02</span> You get an
                  alert with the decision and any note.
                </li>
                <li className="flex gap-2">
                  <span className="font-mono text-brand">03</span> Approved
                  funds land in your Airtel Money wallet.
                </li>
              </ol>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

const inputClass =
  "h-12 w-full rounded-lg border border-ink/20 bg-white px-4 text-[14.5px] focus:border-ink focus:outline-none";

function Field({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="eyebrow text-muted-foreground">
        {label}
      </label>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Summary({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value: string;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-ink/10 bg-paper/50 px-3.5 py-2.5",
        className
      )}
    >
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 text-[13.5px] font-medium text-ink",
          mono && "font-mono"
        )}
      >
        {value || "—"}
      </p>
    </div>
  );
}

function UploadSlot({
  kind,
  title,
  hint,
  required,
  documents,
  onChange,
  icon,
}: {
  kind: DocKind;
  title: string;
  hint: string;
  required?: boolean;
  documents: UploadedDoc[];
  onChange: (docs: UploadedDoc[]) => void;
  icon?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const doc = documents.find(item => item.kind === kind);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    if (file.size > 8 * 1024 * 1024) {
      setLocalError("That file is larger than 8 MB.");
      return;
    }
    setBusy(true);
    try {
      const processed = await fileToDataUrl(file);
      const next = documents.filter(item => item.kind !== kind);
      next.push({ kind, fileName: file.name, ...processed });
      onChange(next);
    } catch {
      setLocalError("We could not read that file. Try a JPG or PNG.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div
      className={cn(
        "rounded-xl border p-4",
        doc
          ? "border-[#0F7A4F]/40 bg-[#0F7A4F]/[0.04]"
          : "border-dashed border-ink/25"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink/70">
            {icon ?? <FileText className="h-4 w-4" />}
          </span>
          <div>
            <p className="text-[13.5px] font-semibold">
              {title} {required && <span className="text-brand">*</span>}
            </p>
            <p className="text-[11px] text-muted-foreground">{hint}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {doc && <Check className="h-4 w-4 text-[#0F7A4F]" />}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            className="rounded-full border-ink/20 text-[12px]"
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <Upload className="mr-1 h-3.5 w-3.5" />
                {doc ? "Replace" : "Upload"}
              </>
            )}
          </Button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={event => handleFile(event.target.files?.[0])}
      />

      {doc && (
        <div className="mt-3 flex items-center gap-3 rounded-lg bg-white p-2">
          {doc.mimeType.startsWith("image/") ? (
            <img
              src={doc.dataUrl}
              alt={title}
              className="h-14 w-20 rounded object-cover"
            />
          ) : (
            <span className="flex h-14 w-20 items-center justify-center rounded bg-paper">
              <FileText className="h-5 w-5 text-ink/50" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium">{doc.fileName}</p>
            <p className="text-[11px] text-muted-foreground">
              {fileSize(doc.size)}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange(documents.filter(item => item.kind !== kind))
            }
            className="rounded-full p-2 text-muted-foreground hover:bg-brand/10 hover:text-brand"
            aria-label={`Remove ${title}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {localError && (
        <p className="mt-2 text-[11.5px] text-brand">{localError}</p>
      )}
    </div>
  );
}
