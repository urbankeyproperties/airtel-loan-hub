# Airtel Loan Hub — Requirements

Airtel-branded digital lending platform for Airtel Money customers in Kenya. Customers discover
loan products, estimate eligibility, model repayments, apply in a guided flow, and follow their
loan through repayment; an operations team reviews and decides applications.

## 1. Public marketing experience

- **Landing page** presents the three loan tiers (Express, Flex, Plus) with limits, terms and
  indicative pricing; a how-it-works walkthrough; security/trust indicators; customer
  testimonials; and an FAQ.
- **Eligibility checker** takes an Airtel Money phone number and returns an estimated credit
  score, borrowing limit, wallet summary (balance, monthly inflow, tenure) and the offers that
  fit the limit. The estimate is deterministic per phone number so the same number always gets
  the same result.
- **Repayment calculator** lets a visitor pick a product, amount and term, and shows monthly
  payment, interest, service fee, total repayable and a month-by-month schedule preview.
  The calculator can hand its values to the application wizard.

## 2. Application flow

A five-step wizard: personal details → employment and income → loan request (product, amount,
term, purpose) → KYC document upload → review and submit.

- Applicants must be signed in to start; a signed-out visitor is routed to sign-in and returned
  to the wizard.
- Validation: full name, 7–8 digit national ID, age 18+, county, employment status, monthly
  income > 0, amount within the product range and within the applicant's credit limit, term
  within the product's terms, ID document and selfie attached, declaration accepted.
- KYC documents (national ID front/back and selfie; images or PDF, ≤ 4 MB each) are uploaded to
  private storage and served to staff through short-lived signed URLs.
- Submitting creates a reference number (`AL-XXXXXXXX`), records a timeline event, notifies the
  applicant and shows a confirmation screen.

## 3. Guest tracking

Anyone holding a reference number and the applicant's phone number can see the current stage,
loan summary, timeline and any decision note — without signing in.

## 4. Customer dashboard

- Wallet summary: Airtel Money balance, credit limit and score band.
- Active loan card: outstanding balance, next due date, repayment progress and a "Repay now"
  action that settles the next installment.
- List of applications with status chips and links to detail pages.
- Application detail: full status timeline (submitted → review → decision → disbursement),
  terms, repayment schedule, uploaded documents and decision notes.
- Repayment history across loans.
- Notifications: unread badge, list of status alerts, mark-all-read, and a toast when a new
  alert arrives while the dashboard is open.

## 5. Operations console (staff)

- Staff sign in with a phone number and PIN and land on `/ops`.
- KPI row: awaiting decision, approved this month, disbursed value this month, overdue
  installments.
- Queue with search (name, phone, reference) and status filter; newest first.
- Case file: applicant and wallet details, requested terms, documents (signed previews), and
  decision actions — start review, approve (optionally adjusted amount/term, with note),
  decline (reason required), mark disbursed (generates the repayment schedule).
- Every transition is recorded in the timeline with actor and note; the applicant is notified.
- Status changes respect the state machine; invalid transitions are rejected.

## 6. Accounts

- Demo sign-in with phone number + PIN (customer or staff). Seeded staff and customer accounts
  are shown on the sign-in screen.
- Registration creates a customer account with a wallet profile derived from the phone number.
- Session cookie (SameSite=None; Secure, httpOnly) plus a bearer-token fallback stored in the
  browser so the embedded preview works even when third-party cookies are blocked.

## 7. Non-goals

- No real disbursement, payment gateway or credit bureau integration; repayment is simulated.
- No Manus OAuth login — this product uses its own phone/PIN accounts.
