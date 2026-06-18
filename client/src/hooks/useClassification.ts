import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import { apiPost } from "../lib/api";
import { ALL_CATEGORIES, LLM_CATEGORIES, PROMPTS_BY_CATEGORY } from "../lib/promptsByCategory";

type PromptsByCategory = Record<string, { id: string; label: string }[]>;

export interface ClassifyApiResponse {
  category: string;
  rankedCategories: { category: string; score: number }[];
  prompts: Record<"it", PromptsByCategory>;
}

function buildSyntheticResult(category: string): ClassifyApiResponse {
  // Mirrors the backend's two classify branches (readingTool.service.ts): a forced
  // "confusing_passage" lists all 5 categories, anything else only ranks among the 4 the LLM
  // actually chooses from.
  const categories: readonly string[] =
    category === "confusing_passage" ? ALL_CATEGORIES : LLM_CATEGORIES;
  return {
    category,
    rankedCategories: categories.map((c) => ({
      category: c,
      score: c === category ? 1 : 0,
    })),
    prompts: PROMPTS_BY_CATEGORY,
  };
}

export function useClassification(
  selection: TextSelection,
  knownCategory?: string | null,
): { result: ClassifyApiResponse | null; loading: boolean; error: boolean } {
  const [result, setResult] = useState<ClassifyApiResponse | null>(
    knownCategory ? buildSyntheticResult(knownCategory) : null,
  );
  const [loading, setLoading] = useState(!knownCategory);
  const [error, setError] = useState(false);

  const { selectedText, context } = selection;

  useEffect(() => {
    if (knownCategory) {
      setResult(buildSyntheticResult(knownCategory));
      setLoading(false);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setResult(null);
    setError(false);
    apiPost<ClassifyApiResponse>("/api/classify", { selectedText, surroundingContext: context })
      .then((data) => { if (!cancelled) setResult(data); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedText, context, knownCategory]);

  return { result, loading, error };
}
