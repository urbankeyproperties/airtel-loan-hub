import { systemRouter } from "./_core/systemRouter";
import { router } from "./_core/trpc";
import { authRouter } from "./routers/auth";
import { loansRouter } from "./routers/loans";
import { opsRouter } from "./routers/ops";

export const appRouter = router({
  system: systemRouter,
  auth: authRouter,
  loans: loansRouter,
  ops: opsRouter,
});

export type AppRouter = typeof appRouter;
