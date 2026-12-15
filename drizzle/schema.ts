import {
  date,
  index,
  int,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/** Airtel Money customers and loan operations staff. */
export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    phone: varchar("phone", { length: 20 }).notNull().unique(),
    fullName: varchar("fullName", { length: 120 }).notNull(),
    pinHash: varchar("pinHash", { length: 255 }).notNull(),
    role: mysqlEnum("role", ["customer", "staff"])
      .default("customer")
      .notNull(),
    /** Wallet / credit model, derived from the phone number at sign-up. */
    creditScore: int("creditScore").default(600).notNull(),
    creditLimit: int("creditLimit").default(5000).notNull(),
    walletBalance: int("walletBalance").default(0).notNull(),
    monthlyInflow: int("monthlyInflow").default(0).notNull(),
    tenureMonths: int("tenureMonths").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
    lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  },
  table => [index("users_role_idx").on(table.role)]
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: int("id").autoincrement().primaryKey(),
    token: varchar("token", { length: 64 }).notNull().unique(),
    userId: int("userId").notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("sessions_user_idx").on(table.userId)]
);

export const applications = mysqlTable(
  "applications",
  {
    id: int("id").autoincrement().primaryKey(),
    reference: varchar("reference", { length: 16 }).notNull().unique(),
    /** Airtel Money transaction/reference ID supplied by the applicant. */
    transactionReference: varchar("transactionReference", { length: 120 }),
    /** Opaque browser token used for guest status polling; never shown in Telegram. */
    guestToken: varchar("guestToken", { length: 64 }).unique(),
    userId: int("userId").notNull(),
    product: mysqlEnum("product", ["express", "flex", "plus"]).notNull(),
    status: mysqlEnum("status", [
      "submitted",
      "under_review",
      "approved",
      "declined",
      "disbursed",
      "closed",
    ])
      .default("submitted")
      .notNull(),
    /** Private workflow state used between the guest UI and Telegram reviewer. */
    guestState: varchar("guestState", { length: 32 })
      .default("awaiting_transaction_reference")
      .notNull(),

    /** Requested terms. */
    amount: int("amount").notNull(),
    termMonths: int("termMonths").notNull(),
    interestRateBps: int("interestRateBps").notNull(),
    interest: int("interest").notNull(),
    serviceFee: int("serviceFee").notNull(),
    monthlyPayment: int("monthlyPayment").notNull(),
    totalRepayable: int("totalRepayable").notNull(),
    purpose: varchar("purpose", { length: 160 }).notNull(),

    /** Applicant snapshot (kept even if the profile later changes). */
    fullName: varchar("fullName", { length: 120 }).notNull(),
    nationalId: varchar("nationalId", { length: 20 }).notNull(),
    dateOfBirth: date("dateOfBirth", { mode: "string" }).notNull(),
    county: varchar("county", { length: 60 }).notNull(),
    employmentStatus: varchar("employmentStatus", { length: 40 }).notNull(),
    employer: varchar("employer", { length: 120 }),
    monthlyIncome: int("monthlyIncome").notNull(),
    existingObligations: int("existingObligations").default(0).notNull(),

    /** Decision + disbursement trail. */
    decisionNote: text("decisionNote"),
    reviewedBy: varchar("reviewedBy", { length: 120 }),
    reviewedAt: timestamp("reviewedAt"),
    disbursedAt: timestamp("disbursedAt"),
    telegramMessageId: int("telegramMessageId"),
    otpSubmittedAt: timestamp("otpSubmittedAt"),

    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("applications_user_idx").on(table.userId),
    index("applications_status_idx").on(table.status),
  ]
);

export const documents = mysqlTable(
  "documents",
  {
    id: int("id").autoincrement().primaryKey(),
    applicationId: int("applicationId").notNull(),
    kind: mysqlEnum("kind", [
      "national_id_front",
      "national_id_back",
      "selfie",
    ]).notNull(),
    fileName: varchar("fileName", { length: 255 }).notNull(),
    mimeType: varchar("mimeType", { length: 100 }).notNull(),
    size: int("size").notNull(),
    /** Private storage key; served only through short-lived signed URLs. */
    storageKey: varchar("storageKey", { length: 500 }),
    /** Fallback when object storage is unavailable (demo only). */
    dataUrl: mediumtext("dataUrl"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("documents_application_idx").on(table.applicationId)]
);

export const applicationEvents = mysqlTable(
  "application_events",
  {
    id: int("id").autoincrement().primaryKey(),
    applicationId: int("applicationId").notNull(),
    type: varchar("type", { length: 40 }).notNull(),
    message: text("message").notNull(),
    actorRole: varchar("actorRole", { length: 20 }).notNull(),
    actorName: varchar("actorName", { length: 120 }).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("events_application_idx").on(table.applicationId)]
);

export const repayments = mysqlTable(
  "repayments",
  {
    id: int("id").autoincrement().primaryKey(),
    applicationId: int("applicationId").notNull(),
    userId: int("userId").notNull(),
    installmentNo: int("installmentNo").notNull(),
    amount: int("amount").notNull(),
    dueDate: date("dueDate", { mode: "string" }).notNull(),
    paidAt: timestamp("paidAt"),
    status: mysqlEnum("status", ["due", "paid", "overdue"])
      .default("due")
      .notNull(),
    method: varchar("method", { length: 40 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("repayments_application_idx").on(table.applicationId),
    index("repayments_user_idx").on(table.userId),
  ]
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    applicationId: int("applicationId"),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    kind: mysqlEnum("kind", ["status", "repayment", "system"])
      .default("status")
      .notNull(),
    readAt: timestamp("readAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("notifications_user_idx").on(table.userId)]
);

export type User = typeof users.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type ApplicationEvent = typeof applicationEvents.$inferSelect;
export type Repayment = typeof repayments.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
