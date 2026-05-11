import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../components/Reader";

type PromptsByCategory = Record<string, Record<string, { id: string; label: string }[]>>;

export interface ClassifyApiResponse {
  category: string;
  rankedCategories: { category: string; score: number }[];
  prompts: Record<Language, PromptsByCategory>;
}

export function useClassification(
  selection: TextSelection,
  language: Language
): { result: ClassifyApiResponse | null; loading: boolean; error: boolean } {
  const [result, setResult] = useState<ClassifyApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const { selectedText, context } = selection;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setResult(null);
    setError(false);
    fetch("/api/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedText,
        surroundingContext: context,
        language,
      }),
    })
      .then((res) => res.json() as Promise<ClassifyApiResponse>)
      .then((data) => { if (!cancelled) setResult(data); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedText, context]);

  return { result, loading, error };
}
