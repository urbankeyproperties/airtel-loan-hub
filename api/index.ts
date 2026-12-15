import { createApp } from "../server/_core/app";

// Vercel sends /api/* requests to this Express-compatible serverless function.
// The browser SPA is served separately from dist/public by vercel.json.
export default createApp();
