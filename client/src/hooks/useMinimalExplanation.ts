import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import { apiPost } from "../lib/api";

export interface MinimalApiResponse { it: string }

// Mirrors the selectedText cap enforced by the Zod schemas in
// backend/src/controllers/readingTool.controller.ts.
const MAX_SELECTION_CHARS = 1000;
const ERROR_TOO_LONG = "Selezione eccessivamente lunga.";
const ERROR_NETWORK = "Errore di rete.";

export function useMinimalExplanation(
  selection: TextSelection | null,
): {
  responses: MinimalApiResponse | null;
  loading: boolean;
  error: boolean;
  errorMessage: string;
} {
  const [responses, setResponses] = useState<MinimalApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const selectedText = selection?.selectedText ?? null;
  const context = selection?.context ?? null;

  useEffect(() => {
    if (selectedText === null) {
      setResponses(null);
      setError(false);
      setErrorMessage("");
      return;
    }

    if (selectedText.length > MAX_SELECTION_CHARS) {
      setResponses(null);
      setError(true);
      setErrorMessage(ERROR_TOO_LONG);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setResponses(null);
    setError(false);
    setErrorMessage("");
    apiPost<MinimalApiResponse>("/api/minimal", {
      selectedText,
      surroundingContext: context,
    })
      .then((data) => { if (!cancelled) setResponses(data); })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setErrorMessage(ERROR_NETWORK);
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedText, context]);

  return { responses, loading, error, errorMessage };
}
