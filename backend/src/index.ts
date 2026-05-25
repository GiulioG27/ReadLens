import "dotenv/config";
import express from "express";
import type { Request, Response, ErrorRequestHandler } from "express";
import cors from "cors";
import router from "./router";

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is not set");
}

const app = express();

// TODO: restrict to actual client origin via CLIENT_ORIGIN env var before any deployment
app.use(cors());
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
