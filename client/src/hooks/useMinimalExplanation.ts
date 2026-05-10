import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../components/Reader";

interface MinimalApiResponse { response: string }

export function useMinimalExplanation(
  selection: TextSelection | null,
  language: Language
): { response: string | null; loading: boolean; error: boolean } {
  const [response, setResponse] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!selection) {
      setResponse(null);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setResponse(null);
    setError(false);
    fetch("/api/minimal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedText: selection.selectedText,
        surroundingContext: selection.context,
        language,
      }),
    })
      .then((res) => res.json() as Promise<MinimalApiResponse>)
      .then((data) => {
        if (!cancelled) setResponse(data.response ?? null);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [selection, language]);

  return { response, loading, error };
}
