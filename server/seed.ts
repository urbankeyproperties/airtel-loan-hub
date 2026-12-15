/**
 * Demo data for Airtel Loan Hub. Run with `pnpm tsx server/seed.ts` once the
 * schema is migrated. Safe to run repeatedly: it exits when the staff account
 * already exists.
 */
import { DEMO_CUSTOMER, DEMO_STAFF } from "../shared/const";
import { profileForPhone } from "../shared/eligibility";
import { hashPin } from "./auth";
import {
  createApplication,
  createUser,
  decideApplication,
  findUserByPhone,
  getDb,
  markDisbursed,
  repayNextInstallment,
  startReview,
  updateUserWallet,
} from "./db";
import { applications, users } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import type { NewDocumentInput } from "./db";
import type { ProductId } from "../shared/loan";

function sampleDocument(kind: "national_id_front" | "selfie", name: string, id: string): NewDocumentInput {
  const title = kind === "selfie" ? "Live selfie" : "National ID";
  const subtitle = kind === "selfie" ? "Captured during application" : `ID number ${id}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="460" viewBox="0 0 720 460">
  <rect width="720" height="460" fill="#f2ede4"/>
  <rect x="24" y="24" width="672" height="412" rx="18" fill="#ffffff" stroke="#0b0b0c" stroke-width="3"/>
  <rect x="24" y="24" width="672" height="86" rx="18" fill="#e40000"/>
  <text x="52" y="78" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#ffffff">AIRTEL LOAN HUB · KYC SAMPLE</text>
  <circle cx="140" cy="250" r="62" fill="#0b0b0c"/>
  <text x="140" y="268" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="40" fill="#ffffff">${name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)}</text>
  <text x="236" y="222" font-family="Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#0b0b0c">${name}</text>
  <text x="236" y="262" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#4a4a4a">${title}</text>
  <text x="236" y="298" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="#4a4a4a">${subtitle}</text>
  <text x="52" y="396" font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#8a8a8a">Illustrative document for the demo environment. Not a real ID.</text>
</svg>`;
  return {
    kind,
    fileName: `${kind}.svg`,
    mimeType: "image/svg+xml",
    size: Buffer.byteLength(svg),
    dataUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
  };
}

const COUNTIES = ["Nairobi", "Kiambu", "Mombasa", "Kisumu", "Nakuru", "Machakos"];

async function createCustomer(input: {
  phone: string;
  name: string;
  pin: string;
  county: string;
  dob: string;
  employment: "employed" | "self_employed" | "business_owner" | "student" | "unemployed";
  employer: string | null;
  income: number;
  obligations: number;
}) {
  const profile = profileForPhone(input.phone);
  const userId = await createUser({
    phone: input.phone,
    fullName: input.name,
    pinHash: hashPin(input.pin),
    role: "customer",
    ...profile,
  });
  return { userId, profile };
}

async function backdate(applicationId: number, daysAgo: number) {
  const db = await getDb();
  if (!db) return;
  const when = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  await db.update(applications).set({ createdAt: when }).where(eq(applications.id, applicationId));
}

async function main() {
  const existingStaff = await findUserByPhone(DEMO_STAFF.phone);
  if (existingStaff) {
    console.log("[seed] Demo data already present — nothing to do.");
    process.exit(0);
  }

  // Staff
  await createUser({
    phone: DEMO_STAFF.phone,
    fullName: "Wanjiru Kamau",
    pinHash: hashPin(DEMO_STAFF.pin),
    role: "staff",
    creditScore: 0,
    creditLimit: 0,
    walletBalance: 0,
    monthlyInflow: 0,
    tenureMonths: 0,
  });

  // Demo customer shown on the sign-in screen.
  const demo = await createCustomer({
    phone: DEMO_CUSTOMER.phone,
    name: "Amina Njeri",
    pin: DEMO_CUSTOMER.pin,
    county: "Nairobi",
    dob: "1993-04-18",
    employment: "business_owner",
    employer: "Njeri Fabrics, Gikomba",
    income: 62_000,
    obligations: 8_000,
  });

  // A handful of applicants in different states of the pipeline.
  const applicants = [
    {
      phone: "0722334455",
      name: "Brian Otieno",
      county: "Kisumu",
      dob: "1990-11-02",
      employment: "employed" as const,
      employer: "Lakeview Logistics",
      income: 48_000,
      obligations: 6_500,
      product: "flex" as ProductId,
      amount: 40_000,
      term: 4,
      purpose: "Buy a second-hand delivery motorcycle",
      daysAgo: 1,
      stage: "submitted" as const,
    },
    {
      phone: "0733445566",
      name: "Grace Wambui",
      county: "Kiambu",
      dob: "1987-02-27",
      employment: "business_owner" as const,
      employer: "Wambui Grocers",
      income: 120_000,
      obligations: 20_000,
      product: "plus" as ProductId,
      amount: 120_000,
      term: 12,
      purpose: "Restock the shop ahead of the school term",
      daysAgo: 3,
      stage: "approved" as const,
    },
    {
      phone: "0744556677",
      name: "Peter Mwangi",
      county: "Nakuru",
      dob: "1995-07-09",
      employment: "self_employed" as const,
      employer: "Mwangi Boda Services",
      income: 39_000,
      obligations: 3_000,
      product: "flex" as ProductId,
      amount: 15_000,
      term: 3,
      purpose: "Repair the boda and cover insurance",
      daysAgo: 40,
      stage: "disbursed" as const,
    },
    {
      phone: "0755667788",
      name: "Faith Achieng",
      county: "Mombasa",
      dob: "1999-09-14",
      employment: "employed" as const,
      employer: "Coast Hospitality Ltd",
      income: 18_000,
      obligations: 9_000,
      product: "flex" as ProductId,
      amount: 25_000,
      term: 6,
      purpose: "Pay rent deposit",
      daysAgo: 6,
      stage: "declined" as const,
    },
    {
      phone: "0766778899",
      name: "Samuel Kariuki",
      county: "Machakos",
      dob: "1984-12-30",
      employment: "business_owner" as const,
      employer: "Kariuki Hardware",
      income: 210_000,
      obligations: 35_000,
      product: "plus" as ProductId,
      amount: 80_000,
      term: 9,
      purpose: "Expand the hardware yard",
      daysAgo: 2,
      stage: "under_review" as const,
    },
  ];

  const staff = { id: 0, phone: DEMO_STAFF.phone, fullName: "Wanjiru Kamau", role: "staff" as const, creditScore: 0, creditLimit: 0, walletBalance: 0, monthlyInflow: 0, tenureMonths: 0 };

  for (const applicant of applicants) {
    const { userId, profile } = await createCustomer({
      phone: applicant.phone,
      name: applicant.name,
      pin: "1234",
      county: applicant.county,
      dob: applicant.dob,
      employment: applicant.employment,
      employer: applicant.employer,
      income: applicant.income,
      obligations: applicant.obligations,
    });

    if (profile.creditLimit < applicant.amount) {
      await updateUserWallet(userId, { creditLimit: applicant.amount + 25_000 });
    }

    const { id, reference } = await createApplication(
      {
        userId,
        product: applicant.product,
        amount: applicant.amount,
        termMonths: applicant.term,
        purpose: applicant.purpose,
        fullName: applicant.name,
        nationalId: String(20_000_000 + (userId * 137_531) % 9_000_000),
        dateOfBirth: applicant.dob,
        county: applicant.county,
        employmentStatus: applicant.employment,
        employer: applicant.employer,
        monthlyIncome: applicant.income,
        existingObligations: applicant.obligations,
      },
      [sampleDocument("national_id_front", applicant.name, String(20_000_000 + userId)), sampleDocument("selfie", applicant.name, "")],
    );

    if (applicant.stage !== "submitted") {
      await startReview(id, staff);
    }
    if (applicant.stage === "declined") {
      await decideApplication(id, staff, {
        outcome: "declined",
        note: "Affordability gap: declared obligations take more than half of verified monthly inflow. Reapply after clearing the existing facility.",
      });
    }
    if (applicant.stage === "approved" || applicant.stage === "disbursed") {
      await decideApplication(id, staff, {
        outcome: "approved",
        note: "Wallet activity and documents check out.",
      });
    }
    if (applicant.stage === "disbursed") {
      await markDisbursed(id, staff);
      await repayNextInstallment(userId, id);
    }

    await backdate(id, applicant.daysAgo);
    console.log(`[seed] ${applicant.stage.padEnd(12)} ${reference} — ${applicant.name}`);
  }

  // A small approved loan for the demo account so its dashboard has content.
  const demoApp = await createApplication(
    {
      userId: demo.userId,
      product: "flex",
      amount: 12_000,
      termMonths: 3,
      purpose: "Buy stock for the fabric stall",
      fullName: "Amina Njeri",
      nationalId: "28431907",
      dateOfBirth: "1993-04-18",
      county: "Nairobi",
      employmentStatus: "business_owner",
      employer: "Njeri Fabrics, Gikomba",
      monthlyIncome: 62_000,
      existingObligations: 8_000,
    },
    [sampleDocument("national_id_front", "Amina Njeri", "28431907"), sampleDocument("selfie", "Amina Njeri", "")],
  );
  await startReview(demoApp.id, staff);
  await decideApplication(demoApp.id, staff, {
    outcome: "approved",
    note: "Consistent Airtel Money inflows for 14 months.",
  });
  await markDisbursed(demoApp.id, staff);
  await backdate(demoApp.id, 12);
  console.log(`[seed] disbursed     ${demoApp.reference} — Amina Njeri (demo account)`);

  // Keep the seeded wallet limits consistent with what the applicants asked for.
  const db = await getDb();
  if (db) {
    const rows = await db.select({ id: users.id }).from(users);
    console.log(`[seed] ${rows.length} accounts ready.`);
  }

  console.log(`[seed] Done. Staff: ${DEMO_STAFF.phone} / ${DEMO_STAFF.pin} · Customer: ${DEMO_CUSTOMER.phone} / ${DEMO_CUSTOMER.pin}`);
  process.exit(0);
}

main().catch((error) => {
  console.error("[seed] Failed:", error);
  process.exit(1);
});
