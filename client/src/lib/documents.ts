import { apiGet, apiPost, apiDelete } from "./api";
import type { DocumentMeta, TextDocument } from "../types";

export function fetchDocuments(): Promise<DocumentMeta[]> {
  return apiGet(`/api/documents`);
}

export function fetchDocument(
  id: string,
): Promise<TextDocument & { id: string; createdAt: string }> {
  return apiGet(`/api/documents/${encodeURIComponent(id)}`);
}

export function createDocument(
  title: string,
  content: string,
): Promise<DocumentMeta> {
  return apiPost("/api/documents", { title, content });
}

export function deleteDocument(id: string): Promise<void> {
  return apiDelete(`/api/documents/${encodeURIComponent(id)}`);
}
