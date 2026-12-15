import { createApp } from "../server/_core/app";
import type { Request, Response } from "express";

// Vercel sends /api/* requests to this Express-compatible serverless function.
// The browser SPA is served separately from dist/public by vercel.json.
const app = createApp();

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
