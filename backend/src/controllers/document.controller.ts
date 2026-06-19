import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { documentService } from "../services/documentService";

function isHttpError(err: unknown): err is Error & { status: number } {
  return err instanceof Error && typeof (err as Error & { status?: number }).status === "number";
}

const CreateDocumentSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(500_000),
});

export async function createDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const parsed = CreateDocumentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  try {
    const { title, content } = parsed.data;
    const doc = await documentService.createDocument({
      userId: req.participantId!,
      title,
      content,
      charCount: content.length,
    });
    res.status(201).json({
      id: doc.id,
      title: doc.title,
      createdAt: doc.createdAt,
      charCount: doc.charCount,
    });
  } catch (err) {
    next(err);
  }
}

export async function listDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const docs = await documentService.getDocuments(req.participantId!);
    res.json(docs);
  } catch (err) {
    next(err);
  }
}

export async function getDocumentHandler(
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
    const doc = await documentService.getDocument(id, req.participantId!);
    res.json(doc);
  } catch (err) {
    if (isHttpError(err) && (err.status === 404 || err.status === 403)) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
}

export async function deleteDocumentHandler(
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
    await documentService.deleteDocument(id, req.participantId!);
    res.status(204).send();
  } catch (err) {
    if (isHttpError(err) && (err.status === 404 || err.status === 403)) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
}
