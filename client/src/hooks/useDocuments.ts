import { useCallback, useEffect, useState } from "react";
import { fetchDocuments, deleteDocument } from "../lib/documents";
import type { DocumentMeta } from "../types";

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentMeta[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchDocuments()
      .then(setDocuments)
      .catch((err: unknown) => console.error("Failed to load documents:", err))
      .finally(() => setLoading(false));
  }, []);

  const removeDocument = useCallback(
    async (id: string) => {
      await deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    },
    [],
  );

  return { documents, loading, removeDocument };
}
