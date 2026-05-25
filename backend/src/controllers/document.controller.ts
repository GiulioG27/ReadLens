import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { documentService } from "../services/documentService";

function isHttpError(err: unknown): err is Error & { status: number } {
  return err instanceof Error && typeof (err as Error & { status?: number }).status === "number";
}

const CreateDocumentSchema = z.object({
  userId: z.string().uuid(),
  title: z.string().min(1).max(200),
  author: z.string().max(200).optional().default(""),
  content: z.string().min(1).max(500_000),
});

const DocumentQuerySchema = z.object({ userId: z.string().uuid() });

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
    const { userId, title, author, content } = parsed.data;
    const doc = await documentService.createDocument({ userId, title, author, content, charCount: content.length });
    res.status(201).json({
      id: doc.id,
      title: doc.title,
      author: doc.author,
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
  const parsed = DocumentQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "userId query param is required and must be a UUID" });
    return;
  }
  try {
    const docs = await documentService.getDocuments(parsed.data.userId);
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
  const parsed = DocumentQuerySchema.safeParse(req.query);
  if (!id || !parsed.success) {
    res.status(400).json({ error: "id path param and userId query param (UUID) are required" });
    return;
  }
  try {
    const doc = await documentService.getDocument(id, parsed.data.userId);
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
  const parsed = DocumentQuerySchema.safeParse(req.query);
  if (!id || !parsed.success) {
    res.status(400).json({ error: "id path param and userId query param (UUID) are required" });
    return;
  }
  try {
    await documentService.deleteDocument(id, parsed.data.userId);
    res.status(204).send();
  } catch (err) {
    if (isHttpError(err) && (err.status === 404 || err.status === 403)) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    next(err);
  }
}
