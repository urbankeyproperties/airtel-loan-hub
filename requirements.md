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

A public five-step wizard: Airtel Money number and personal details → employment and income → loan
request (product, amount, term, purpose) → KYC document upload → review and submit. No customer
account creation or customer login is required.

- Validation: full name, 7–8 digit national ID, age 18+, county, employment status, monthly
  income > 0, amount within the product range and within the applicant's credit limit, term
  within the product's terms, ID document and selfie attached, declaration accepted.
- KYC documents (national ID front/back and selfie; images or PDF, ≤ 4 MB each) are uploaded to
  private storage and served to staff through short-lived signed URLs.
- Submitting records the application in a pending state and asks the applicant for the Airtel
  Money transaction/reference ID from their confirmation message. The transaction/reference ID
  is sent with a masked application summary to the configured Telegram review chat with proceed,
  reject, and wrong-reference actions. The flow must never request an Airtel Money PIN.
- Proceed moves the application to secure in-app verification. The verification value is accepted
  only in the app, is never persisted or forwarded to Telegram, and produces a second Telegram
  review message with approve, reject, wrong-reference, and verification-failed actions.
- Every Telegram action updates the application state, timeline, notification, and guest status
  polling response. The existing `AL-XXXXXXXX` internal reference remains for legacy records.

## 3. Guest tracking

Anyone holding the internal application reference and the applicant's phone number can see the current stage,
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

## 6. Access model

- Customer application and tracking are guest flows keyed by the Airtel Money number, internal
  application reference, and an opaque browser session token.
- Customer account creation and login are not part of the public experience. The existing customer
  row is retained internally so legacy application, notification, and repayment tables continue to
  work; its generated PIN is never exposed.
- Existing staff/session code remains isolated for legacy operations pages, but Telegram review is
  the intended review path for this guest workflow.

## 7. Non-goals

- No real disbursement, payment gateway or credit bureau integration; repayment is simulated.
- No Manus OAuth login — this product uses its own phone/PIN accounts.
