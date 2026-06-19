import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { analyticsService } from "../services/analyticsService";

const LogEventRequestSchema = z.object({
  userId: z.string().uuid(),
  documentId: z.string().uuid().optional(),
  eventType: z.string().min(1).max(100),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export async function logEventHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = LogEventRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    await analyticsService.logEvent({
      participantId: parsed.data.userId,
      documentId: parsed.data.documentId,
      eventType: parsed.data.eventType,
      payload: parsed.data.payload,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
