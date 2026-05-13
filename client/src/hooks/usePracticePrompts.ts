import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";

export interface PracticePromptsResult {
  prompts: {
    it: { label: string }[];
    en: { label: string }[];
  };
}

export interface UsePracticePromptsReturn {
  result: PracticePromptsResult | null;
  loading: boolean;
  error: boolean;
}

export function usePracticePrompts(
  selection: TextSelection,
  category: string | null,
  enabled: boolean,
): UsePracticePromptsReturn {
  const [result, setResult] = useState<PracticePromptsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const { selectedText, context } = selection;

  useEffect(() => {
    if (!enabled || !category) return;
    const controller = new AbortController();
    setLoading(true);
    setResult(null);
    setError(false);
    fetch("/api/practice-prompts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedText,
        surroundingContext: context,
        category,
      }),
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`practice-prompts API error ${res.status}`);
        return res.json() as Promise<PracticePromptsResult>;
      })
      .then((data) => { if (!controller.signal.aborted) setResult(data); })
      .catch((err) => { if (!controller.signal.aborted && err.name !== "AbortError") setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); };
  }, [selectedText, context, category, enabled]);

  return { result, loading, error };
}
