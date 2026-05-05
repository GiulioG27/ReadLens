import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { readingToolService } from "../services/readingTool.service";
import { CategorySchema } from "../domain/classification";

// TODO: max lengths are provisional — revisit once we have data on typical selection sizes
const ReadingToolRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  language: z.enum(["it", "en"]),
});

const MinimalRequestSchema = ReadingToolRequestSchema;

export async function minimalHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = MinimalRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const result = await readingToolService.getMinimalResponse(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

const RespondRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  category: CategorySchema,
  prompt: z.string().min(1).max(1000),
  conversationId: z.string().uuid().optional(),
  language: z.enum(["it", "en"]),
});

export async function respondHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = RespondRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const result = await readingToolService.respond(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function classifyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = ReadingToolRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const result = await readingToolService.classify(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
