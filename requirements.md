# Airtel Loan Hub — Requirements

## Purpose

A public, single-page loan application for Airtel Loan Hub. A visitor can submit the four details needed for a credit review and receives a reference number confirming receipt.

## Application form

The form collects exactly four required fields:

| Field | Behaviour |
| --- | --- |
| Full name | Trimmed; 2–120 characters; letters, spaces, hyphens, apostrophes and periods only. |
| Phone number | Digits, spaces, `+`, hyphens or parentheses; 9–15 digits; stored as digits only. |
| Loan amount | Whole number in the applicant's local currency; between 500 and 10,000,000; displayed with thousands separators. |
| Repayment period | One of 3, 6, 9, 12, 18 or 24 months; defaults to 12 months. |

- Validation runs in the browser before submission and again on the server; field-level messages appear beneath the affected field.
- A short summary confirms the amount and repayment period before submission.
- The submit button shows a pending state and prevents duplicate submissions.
- Server failures are shown in an alert without losing entered values.
- The repayment options and limits are product defaults chosen for this build; adjust them when real lending policy is confirmed.

## Confirmation

A successful submission stores the application and shows a receipt with:

- a unique four-digit reference number;
- the applicant's name, loan amount and repayment period;
- a reference-number confirmation step with a `Proceed to verification` button;
- a verification-code step with a `Verify code` button;
- a final verified state that confirms the application reference and contact number.

The current build validates that the entered reference matches the generated reference and that the verification code contains six digits. Delivery and server-side verification of the code are not connected until an SMS/OTP provider is configured.

"Start another application" returns to a blank form.

## Data and safety

- Applications are stored in the managed MySQL database in `loanApplications` with status `received`.
- The public submission endpoint is rate limited to 5 attempts per connection per 10 minutes.
- No applicant data is exposed through any read API in this version.
- Submissions are not an approval or an offer; final terms are confirmed after review.

## Out of scope (not requested)

- Applicant accounts, login or application tracking.
- Credit scoring, interest calculation or approval workflow.
- SMS or email notifications.
