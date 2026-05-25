import { apiGet, apiPost, apiDelete } from "./api";
import type { DocumentMeta, TextDocument } from "../types";

export function fetchDocuments(userId: string): Promise<DocumentMeta[]> {
  return apiGet(`/api/documents?userId=${encodeURIComponent(userId)}`);
}

export function fetchDocument(
  id: string,
  userId: string,
): Promise<TextDocument & { id: string; createdAt: string }> {
  return apiGet(
    `/api/documents/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`,
  );
}

export function createDocument(
  userId: string,
  title: string,
  author: string,
  content: string,
): Promise<DocumentMeta> {
  return apiPost("/api/documents", { userId, title, author, content });
}

export function deleteDocument(id: string, userId: string): Promise<void> {
  return apiDelete(
    `/api/documents/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`,
  );
}
