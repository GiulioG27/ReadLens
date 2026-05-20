import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { readingToolService } from "../services/readingTool.service";
import { annotationService } from "../services/annotationService";
import { CategorySchema } from "../domain/classification";

const ExerciseRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  category: CategorySchema,
  prompt: z.string().min(1).max(500),
  language: z.enum(["it", "en"]),
});

export async function exerciseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = ExerciseRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const result = await readingToolService.exercise(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// TODO: max lengths are provisional — revisit once we have data on typical selection sizes
const ReadingToolRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  language: z.enum(["it", "en"]),
});

const MinimalRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  userId: z.string().min(1),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().nonnegative(),
});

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

// TODO: prompt max length is provisional — revisit once we have data on typical prompt sizes
const RespondRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  category: CategorySchema,
  prompt: z.string().min(1).max(500),
  conversationId: z.string().uuid().optional(),
  annotationId: z.string().uuid().optional(),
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

const FeedbackRequestSchema = z.object({
  conversationId: z.string().uuid(),
  userAnswer: z.string().min(1).max(2000),
  language: z.enum(["it", "en"]),
});

export async function feedbackHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = FeedbackRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const result = await readingToolService.feedback(parsed.data);
    res.json(result);
  } catch (err: any) {
    if (err.status === 404) {
      res.status(404).json({ error: err.message });
      return;
    }
    next(err);
  }
}

// No `language` field: the LLM returns prompts in both languages in a single call;
// the client selects the appropriate language.
const PracticePromptsRequestSchema = z.object({
  selectedText: z.string().min(1).max(500),
  surroundingContext: z.string().min(1).max(3000),
  category: CategorySchema,
  excludePrompts: z.array(z.string()).optional(),
});

export async function practicePromptsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = PracticePromptsRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const result = await readingToolService.practicePrompts(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

const GetAnnotationsQuerySchema = z.object({
  userId: z.string().min(1),
});

export async function getAnnotationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = GetAnnotationsQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({ error: "userId query param is required" });
    return;
  }

  try {
    const annotations = await annotationService.getAnnotationsByUserId(parsed.data.userId);
    res.json(annotations);
  } catch (err) {
    next(err);
  }
}

export async function deleteAnnotationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { id } = req.params;
  if (!id) {
    res.status(400).json({ error: "id param is required" });
    return;
  }
  try {
    await annotationService.deleteAnnotation(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function deleteInteractionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { id } = req.params;
  if (!id) {
    res.status(400).json({ error: "id param is required" });
    return;
  }
  try {
    await annotationService.deleteInteraction(id);
    res.status(204).send();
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
