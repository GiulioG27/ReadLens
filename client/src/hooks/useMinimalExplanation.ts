import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import { apiPost } from "../lib/api";

export interface MinimalApiResponse { it: string; en: string; annotationId: string }

export function useMinimalExplanation(
  selection: TextSelection | null,
  userId: string,
  documentId?: string,
): { responses: MinimalApiResponse | null; loading: boolean; error: boolean } {
  const [responses, setResponses] = useState<MinimalApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const selectedText = selection?.selectedText ?? null;
  const context = selection?.context ?? null;
  const startOffset = selection?.absoluteStart ?? null;
  const endOffset = selection?.absoluteEnd ?? null;

  useEffect(() => {
    if (selectedText === null || startOffset === null || endOffset === null) {
      setResponses(null);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setResponses(null);
    setError(false);
    apiPost<MinimalApiResponse>("/api/minimal", {
      selectedText,
      surroundingContext: context,
      userId,
      ...(documentId ? { documentId } : {}),
      startOffset,
      endOffset,
    })
      .then((data) => { if (!cancelled) setResponses(data); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedText, context, startOffset, endOffset, userId, documentId]);

  return { responses, loading, error };
}
