import "dotenv/config";
import express from "express";
import type { Request, Response, ErrorRequestHandler } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is not set");
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}
if (!process.env.COOKIE_SECRET) {
  throw new Error("COOKIE_SECRET environment variable is not set");
}
if (!process.env.CLIENT_ORIGIN) {
  throw new Error("CLIENT_ORIGIN environment variable is not set");
}

// Imported only after the env checks above: router (transitively, via the controller/service/
// repository chain) pulls in db.ts, which constructs the Prisma adapter from DATABASE_URL at
// module-load time. CommonJS require() runs in textual order, so this ordering is what makes
// the check above actually run first.
import router from "./router";

const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(cookieParser(process.env.COOKIE_SECRET));
app.use(express.json({ limit: "10mb" }));
app.use(router);

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);

const PORT = process.env.PORT || 3001;

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
// Prevent stale keep-alive connections from Vite's proxy causing ECONNRESET on first
// request after idle: keep connections alive longer than the proxy expects.
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
