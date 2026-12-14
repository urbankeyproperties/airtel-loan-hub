import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { readSessionToken, type SessionUser } from "../auth";
import { findSessionUser } from "../db";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: SessionUser | null;
  sessionToken: string | null;
};

export async function createContext(
  opts: CreateExpressContextOptions,
): Promise<TrpcContext> {
  let user: SessionUser | null = null;
  const sessionToken = readSessionToken(opts.req);

  if (sessionToken) {
    try {
      user = await findSessionUser(sessionToken);
    } catch (error) {
      console.error("[Auth] Session lookup failed", error);
      user = null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
    sessionToken,
  };
}
