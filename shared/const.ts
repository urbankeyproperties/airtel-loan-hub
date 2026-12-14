export const SESSION_COOKIE = "airloan_session";
export const SESSION_TTL_DAYS = 30;
export const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export const UNAUTHED_ERR_MSG = "Please sign in to continue (10001)";
export const NOT_STAFF_ERR_MSG = "This area is for Airtel Loan Hub staff only (10002)";

/** Displayed on the sign-in screen so reviewers can try both roles. */
export const DEMO_STAFF = { phone: "0700000000", pin: "2468", label: "Operations desk" } as const;
export const DEMO_CUSTOMER = { phone: "0712345678", pin: "1234", label: "Demo customer" } as const;

export const BRAND = {
  name: "Airtel Loan Hub",
  red: "#E40000",
  supportPhone: "100",
} as const;
