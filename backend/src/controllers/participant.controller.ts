import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { participantService } from "../services/participantService";
import { participantRepository } from "../repositories/participantRepository";
import { setSessionCookie } from "../middleware/requireAuth";

function isHttpError(err: unknown): err is Error & { status: number } {
  return err instanceof Error && typeof (err as Error & { status?: number }).status === "number";
}

const LoginRequestSchema = z.object({
  participantCode: z.string().min(1).max(100),
});

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = LoginRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const participant = await participantService.login(parsed.data.participantCode);
    setSessionCookie(res, participant.id);
    res.json({ id: participant.id, hasSeenWalkthrough: participant.hasSeenWalkthrough });
  } catch (err) {
    if (isHttpError(err) && err.status === 404) {
      res.status(404).json({ error: err.message });
      return;
    }
    next(err);
  }
}

export async function meHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const participant = await participantRepository.findById(req.participantId!);
    res.json({ id: req.participantId, hasSeenWalkthrough: participant?.hasSeenWalkthrough ?? true });
  } catch (err) {
    next(err);
  }
}

export async function markWalkthroughSeenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await participantService.markWalkthroughSeen(req.participantId!);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
