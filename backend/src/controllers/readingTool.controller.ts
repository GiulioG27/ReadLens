import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

function isHttpError(err: unknown): err is Error & { status: number } {
  return (
    err instanceof Error &&
    typeof (err as Error & { status?: number }).status === "number"
  );
}
import { readingToolService } from "../services/readingTool.service";
import { annotationService } from "../services/annotationService";

import { CategorySchema } from "../domain/classification";

// practice mode deferred — see backend/src/_future/practice/
// const ExerciseRequestSchema = z.object({
//   selectedText: z.string().min(1).max(1000),
//   surroundingContext: z.string().min(1).max(3000),
//   category: CategorySchema,
//   prompt: z.string().min(1).max(500),
//   language: z.enum(["it", "en"]),
// });
//
// export async function exerciseHandler(
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ): Promise<void> {
//   const parsed = ExerciseRequestSchema.safeParse(req.body);
//   if (!parsed.success) {
//     res.status(400).json({ error: parsed.error.flatten() });
//     return;
//   }
//   try {
//     const result = await readingToolService.exercise(parsed.data);
//     res.json(result);
//   } catch (err) {
//     next(err);
//   }
// }

// TODO: max lengths are provisional — revisit once we have data on typical selection sizes
const ReadingToolRequestSchema = z.object({
  selectedText: z.string().min(1).max(1000),
  surroundingContext: z.string().min(1).max(3000),
  annotationId: z.string().uuid().optional(),
});

const MinimalRequestSchema = z.object({
  selectedText: z.string().min(1).max(1000),
  surroundingContext: z.string().min(1).max(3000),
});

const CreateAnnotationSchema = z
  .object({
    documentId: z.string().uuid(),
    selection: z.string().min(1).max(1000),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().nonnegative(),
    minimalResponse: z.object({ it: z.string() }),
  })
  .refine((data) => data.endOffset > data.startOffset, {
    message: "endOffset must be greater than startOffset",
    path: ["endOffset"],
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

export async function createAnnotationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = CreateAnnotationSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const ann = await annotationService.createAnnotation({ ...parsed.data, userId: req.participantId! });
    res.status(201).json({ id: ann.id });
  } catch (err) {
    next(err);
  }
}

// TODO: conversationId is not ownership-checked — any client with a known UUID can append to
// another user's conversation history. Fix by tying conversationId to a session/token.
// TODO: prompt max length is provisional — revisit once we have data on typical prompt sizes
const RespondRequestSchema = z.object({
  selectedText: z.string().min(1).max(1000),
  surroundingContext: z.string().min(1).max(3000),
  category: CategorySchema,
  prompt: z.string().min(1).max(500),
  conversationId: z.string().uuid().optional(),
  annotationId: z.string().uuid().optional(),
  interactionId: z.string().uuid().optional(),
  previousAnswer: z.string().max(2000).optional(),
  userFeedback: z.string().max(500).optional(),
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

// const FeedbackRequestSchema = z.object({
//   conversationId: z.string().uuid(),
//   userAnswer: z.string().min(1).max(2000),
//   language: z.enum(["it", "en"]),
// });
//
// export async function feedbackHandler(
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ): Promise<void> {
//   const parsed = FeedbackRequestSchema.safeParse(req.body);
//   if (!parsed.success) {
//     res.status(400).json({ error: parsed.error.flatten() });
//     return;
//   }
//   try {
//     const result = await readingToolService.feedback(parsed.data);
//     res.json(result);
//   } catch (err: unknown) {
//     if (isHttpError(err) && err.status === 404) {
//       res.status(404).json({ error: err.message });
//       return;
//     }
//     next(err);
//   }
// }
//
// // No `language` field: the LLM returns prompts in both languages in a single call;
// // the client selects the appropriate language.
// const PracticePromptsRequestSchema = z.object({
//   selectedText: z.string().min(1).max(1000),
//   surroundingContext: z.string().min(1).max(3000),
//   category: CategorySchema,
//   excludePrompts: z.array(z.string()).optional(),
// });
//
// export async function practicePromptsHandler(
//   req: Request,
//   res: Response,
//   next: NextFunction,
// ): Promise<void> {
//   const parsed = PracticePromptsRequestSchema.safeParse(req.body);
//   if (!parsed.success) {
//     res.status(400).json({ error: parsed.error.flatten() });
//     return;
//   }
//   try {
//     const result = await readingToolService.practicePrompts(parsed.data);
//     res.json(result);
//   } catch (err) {
//     next(err);
//   }
// }

const GetAnnotationsQuerySchema = z.object({
  documentId: z.string().uuid().optional(),
});

export async function getAnnotationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = GetAnnotationsQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({ error: "documentId query param must be a UUID" });
    return;
  }

  try {
    const annotations = await annotationService.getAnnotationsByUserId(
      req.participantId!,
      parsed.data.documentId,
    );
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
    res.status(400).json({ error: "id path param is required" });
    return;
  }
  try {
    await annotationService.deleteAnnotation(id, req.participantId!);
    res.status(204).send();
  } catch (err) {
    if (isHttpError(err) && (err.status === 404 || err.status === 403)) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
}

export async function updateInteractionSavedStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { id } = req.params;
  if (!id) {
    res.status(400).json({ error: "id path param is required" });
    return;
  }
  const parsed = z.object({ savedToNote: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    await annotationService.updateInteractionSavedStatus(id, req.participantId!, parsed.data.savedToNote);
    res.json({ ok: true });
  } catch (err) {
    if (isHttpError(err) && (err.status === 404 || err.status === 403)) {
      res.status(err.status).json({ error: err.message });
      return;
    }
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
    res.status(400).json({ error: "id path param is required" });
    return;
  }
  try {
    await annotationService.deleteInteraction(id, req.participantId!);
    res.status(204).send();
  } catch (err) {
    if (isHttpError(err) && (err.status === 404 || err.status === 403)) {
      res.status(err.status).json({ error: err.message });
      return;
    }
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
