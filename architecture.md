# Airtel Loan Hub — Architecture & Design

## Stack

- React 19 + Vite single-page client, Wouter routing, Tailwind CSS v4.
- Express server with tRPC (`/api/trpc`) for the submission endpoint.
- Drizzle ORM over managed MySQL; table `loanApplications`.
- Shared Zod schema in `shared/loan.ts` is the single source of validation truth for client and server.

## Structure

```
client/src/pages/Home.tsx                     page shell, brand panel, form/receipt switch
client/src/components/loan/
  LoanApplicationForm.tsx                     form state, validation, tRPC mutation
  ApplicationReceipt.tsx                      reference and verification-code flow
shared/loan.ts                                schema, limits, repayment options, formatting
server/routers.ts                             loans.submit (public, rate limited)
server/db.ts                                  createLoanApplication
drizzle/schema.ts                             loanApplications table
```

## Data flow

1. The form holds string values and validates them with `loanApplicationSchema.safeParse`.
2. Valid values go through `trpc.loans.submit`, which revalidates the same schema.
3. The server normalises the phone number, generates a reference, inserts a row and returns the reference.
4. The client shows the four-digit reference, requires it to be re-entered, then asks for a six-digit verification code before showing the verified state.

The reference and code checks are currently client-side flow validation. A production SMS/OTP provider and server-side verification mutation should replace the local six-digit acceptance rule before launch.

## Design

Three directions considered before choosing:

- Warm editorial fintech (0.62): cream paper, bold red brand block, magazine-like type hierarchy.
- Clinical banking dashboard (0.21): dense cards, cool grey palette, data-first.
- Playful consumer app (0.17): rounded pastels, illustration-led, high colour.

Selected: **warm editorial fintech**.

- **Design movement**: Contemporary African fintech editorial — confident brand colour, generous whitespace, print-inspired numbering.
- **Core principles**: One clear action per screen; trust through plain language; strong red/cream contrast; details treated as part of the brand, not chrome.
- **Colour philosophy**: Airtel red carries urgency and recognition; warm cream and white keep a lending conversation calm and human rather than institutional.
- **Layout paradigm**: Asymmetric split. A full-height red brand panel holds the narrative; a floating white application card on warm paper holds the work. On mobile the panel collapses into a compact header.
- **Signature elements**: Thin concentric arcs in the brand panel; mono step markers (`01`–`04`); dashed-divider receipt card.
- **Interaction philosophy**: Immediate, legible feedback. Focus rings, inline errors, formatted amounts and a pending button make the form feel responsive without motion noise.
- **Animation**: A single 500 ms rise on mount and on receipt; arrow nudges on hover; all motion disabled under `prefers-reduced-motion`.
- **Typography**: Sora for display headlines, Inter for body and controls, IBM Plex Mono for step markers and references.
- **Brand essence**: A straightforward loan application for everyday borrowers — direct, warm, dependable.
- **Brand voice**: Short sentences, no jargon. Examples: "Start with the essentials." / "A loan that moves at your pace."
- **Wordmark & logo**: Lowercase `airtel` wordmark in Sora Bold with a thin divider and a `LOAN HUB` capsule; the app icon is a red tile with a white `a` and a faint arc.
- **Signature brand colour**: `#E40000`.

## Operational notes

- The dev command is the managed `pnpm dev` process on port 3000.
- The managed database is shared between preview and production; schema changes are applied with `pnpm db:push`.
