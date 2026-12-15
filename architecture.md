# Airtel Loan Hub — Architecture & Design

## Stack

React 19 + Vite + Tailwind CSS 4 (client), Express + tRPC (server), Drizzle ORM on managed MySQL.
No Manus OAuth: the app owns phone/PIN accounts with its own session table and cookie.
Single deployment (Express serves the built SPA and `/api/trpc`).

## Directory map

```
client/src
  pages/        Home, Eligibility, CalculatorPage, Apply, Track,
                Dashboard, ApplicationDetail, Ops, NotFound
  components/   brand/Logo, layout/SiteHeader|SiteFooter|AppShell, Calculator,
                ProductCard, StatusBadge, ApplicationTimeline, NotificationBell, ui/*
  lib/          format.ts (KES + dates), session.ts (token storage), trpc.ts
  hooks/useSession.ts
server
  _core/        Express entry, tRPC context, cookie options, static serving
  auth.ts       PIN hashing (scrypt), session create/lookup, request → user
  db.ts         Drizzle queries per domain
  routers/      auth.ts (legacy staff/session support), loans.ts (guest + legacy), ops.ts (staff)
  telegram.ts   masked review messages and callback buttons
  telegramWebhook.ts  Telegram callback state transitions
  seed.ts       demo accounts, sample applications, repayments
shared
  loan.ts       products, quote engine, schedule, validation (client + server)
  eligibility.ts deterministic wallet profile per phone
  status.ts     status metadata + state machine
  const.ts      cookie/session constants
drizzle/schema.ts  users, sessions, applications, documents, application_events,
                   repayments, notifications
```

## Domain model

- **users**: phone (unique), fullName, pinHash, role (customer|staff), creditScore,
  creditLimit, walletBalance, monthlyInflow, tenureMonths.
- **sessions**: opaque 48-char token, userId, expiresAt (30 days).
- **applications**: internal reference (unique), optional applicant-supplied Airtel Money
  transaction/reference ID, optional guestToken, userId (internal customer row), guestState,
  product, status, amount, termMonths,
  computed interest/serviceFee/monthlyPayment/totalRepayable, KYC fields, decision note, reviewer,
  reviewedAt, disbursedAt, Telegram message ID, and verification timestamp.
- **documents**: applicationId, kind, fileName, mimeType, size, storageKey (private/) or
  dataUrl fallback.
- **application_events**: applicationId, type, message, actorRole, actorName — the timeline.
- **repayments**: applicationId, installmentNo, amount, dueDate, paidAt, status.
- **notifications**: userId, applicationId, title, body, kind, readAt.

State machine: submitted → under_review → approved → disbursed → closed, with
submitted|under_review → declined. Disbursement generates the repayment schedule; paying the
last installment closes the loan. Every transition writes an event + notification inside a
transaction.

## Access & review

- Customers enter directly into the public application wizard; no customer login or registration
  is exposed. A hidden internally generated customer row preserves existing foreign-key ownership
  for notifications, documents, and repayments.
- Each guest application receives an internal application reference and a 48-character browser
  token. The applicant supplies an Airtel Money transaction/reference ID before Telegram review;
  no wallet PIN is requested. The token is used only for guest status polling and is not included
  in Telegram messages.
- Telegram messages contain a masked phone and application summary only. National ID, KYC files,
  and verification values stay out of Telegram. The webhook is protected by an optional Telegram
  secret header and updates the application timeline transactionally.
- Existing PIN/session helpers and `protectedProcedure`/`staffProcedure` remain available for
  legacy operations pages, but they are no longer part of the customer journey.

## Storage

KYC uploads go through `storagePutPrivate` (`private/` space) and are only exposed through a
staff-only `documentUrl` procedure that returns a 5-minute signed URL. If storage is not
configured, the upload falls back to a data URL stored in the row.

## Design direction

Blueprint style: confident Airtel red on warm paper and near-black, editorial fintech.

- **Design movement**: Swiss editorial grid meets Nairobi street-fintech — bold display type,
  hard 1px rules, numbered sections, photography with warm daylight.
- **Core principles**: (1) Numbers first — every figure is large and legible; (2) one decisive
  red accent per screen, never a wash; (3) hard edges and offset borders instead of soft
  shadows; (4) asymmetric, left-aligned layouts that read like a newspaper spread.
- **Color philosophy**: Airtel red `#E40000` is the signature — energy, urgency, action. Ink
  `#0B0B0C` grounds it with seriousness (money, regulation). Warm paper `#F6F3EE` keeps the
  page human instead of clinical white. Success uses deep green `#0F7A4F`, caution amber.
- **Layout paradigm**: split editorial spreads; sticky numbered section labels; photo cards
  that overlap panels; dashboard as a left rail + wide content canvas with a data table, not a
  grid of floating widgets.
- **Signature elements**: (1) the red "signal arc" brand swoosh; (2) mono reference chips
  (`AL-7K2M9QX4`) and mono figures; (3) numbered section markers (`01 — Products`).
- **Interaction philosophy**: direct and quick — one primary action per screen, inline
  validation, sliders that update totals instantly, no dead ends (every status links onward).
- **Animation**: restrained; 200–400 ms ease-out fades and 6 px rises on section entry, count-up
  on money figures, hover lift of 2 px on cards, stepper progress bar that fills.
- **Typography**: Sora (600–800) for display headlines, Inter for body, JetBrains Mono for
  references, codes and tabular figures. Headlines are tight (-0.03em), body 16–18 px, labels
  uppercase 11 px with 0.14em tracking.
- **Brand essence**: "The fastest way for Airtel Money customers to borrow and repay with
  dignity." Personality: assured, plainspoken, quick.
- **Brand voice**: short declarative lines, local specificity, no hype. Examples: "Borrow what
  you need. Repay at your pace." / "Your limit is ready. KES 45,000, no collateral."
- **Wordmark & logo**: lowercase "airtel" set in Sora ExtraBold with a red signal arc sweeping
  over the "a" and a red dot terminal — used in the header, footer and app rail.
- **Signature brand color**: Airtel red `#E40000`.
