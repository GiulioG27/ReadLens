import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../components/Reader";

interface ClassifyApiResponse {
  category: string;
  prompts: Record<string, Record<string, { id: string; label: string }[]>>;
}

export function useClassification(
  selection: TextSelection,
  language: Language
): { result: ClassifyApiResponse | null; loading: boolean; error: boolean } {
  const [result, setResult] = useState<ClassifyApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setResult(null);
    setError(false);
    fetch("/api/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedText: selection.selectedText,
        surroundingContext: selection.context,
        language,
      }),
    })
      .then((res) => res.json() as Promise<ClassifyApiResponse>)
      .then((data) => { if (!cancelled) setResult(data); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selection, language]);

  return { result, loading, error };
}
