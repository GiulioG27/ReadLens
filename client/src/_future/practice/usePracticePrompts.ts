import { useEffect, useState } from "react";
import type { TextSelection } from "../../hooks/useTextSelection";
import { apiPost } from "../../lib/api";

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
  excludePrompts?: string[],
): UsePracticePromptsReturn {
  const [result, setResult] = useState<PracticePromptsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const { selectedText, context } = selection;
  const excludeKey = excludePrompts?.join("|") ?? "";

  useEffect(() => {
    if (!enabled || !category) return;
    const controller = new AbortController();
    setLoading(true);
    setResult(null);
    setError(false);
    apiPost<PracticePromptsResult>(
      "/api/practice-prompts",
      {
        selectedText,
        surroundingContext: context,
        category,
        ...(excludePrompts?.length ? { excludePrompts } : {}),
      },
      controller.signal,
    )
      .then((data) => { if (!controller.signal.aborted) setResult(data); })
      .catch((err) => { if (!controller.signal.aborted && err.name !== "AbortError") setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedText, context, category, enabled, excludeKey]);

  return { result, loading, error };
}
