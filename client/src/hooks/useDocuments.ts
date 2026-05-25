import { useCallback, useEffect, useState } from "react";
import { fetchDocuments, deleteDocument } from "../lib/documents";
import type { DocumentMeta } from "../types";

export function useDocuments(userId: string) {
  const [documents, setDocuments] = useState<DocumentMeta[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    fetchDocuments(userId)
      .then(setDocuments)
      .catch((err: unknown) => console.error("Failed to load documents:", err))
      .finally(() => setLoading(false));
  }, [userId]);

  const addDocument = useCallback((doc: DocumentMeta) => {
    setDocuments((prev) => [doc, ...prev]);
  }, []);

  const removeDocument = useCallback(
    async (id: string) => {
      await deleteDocument(id, userId);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    },
    [userId],
  );

  return { documents, loading, addDocument, removeDocument };
}
