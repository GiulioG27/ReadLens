import type { Request, Response, NextFunction } from "express";

const SESSION_COOKIE_NAME = "session_id";
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 180; // 180 days

export function setSessionCookie(res: Response, participantId: string): void {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie(SESSION_COOKIE_NAME, participantId, {
    httpOnly: true,
    // Browsers reject SameSite=None cookies unless Secure is also set, which requires HTTPS —
    // unavailable in local dev. "lax" works fine there since localhost:5173/localhost:3001
    // share the same registrable domain (only the port differs) and are same-site for cookies.
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    signed: true,
    maxAge: SESSION_MAX_AGE_MS,
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const participantId = req.signedCookies?.[SESSION_COOKIE_NAME];
  if (typeof participantId !== "string" || !participantId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  req.participantId = participantId;
  next();
}
