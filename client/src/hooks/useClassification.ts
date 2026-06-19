import { useEffect, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { LogEvent } from "./useAnalytics";
import { apiPost } from "../lib/api";
import { ALL_CATEGORIES, LLM_CATEGORIES, PROMPTS_BY_CATEGORY } from "../lib/promptsByCategory";

type PromptsByCategory = Record<string, { id: string; label: string }[]>;

export interface ClassifyApiResponse {
  category: string;
  rankedCategories: { category: string; score: number }[];
  prompts: Record<"it", PromptsByCategory>;
}

export interface StoredClassification {
  category: string;
  rankedCategories: { category: string; score: number }[];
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

function buildStoredResult(stored: StoredClassification): ClassifyApiResponse {
  return { ...stored, prompts: PROMPTS_BY_CATEGORY };
}

export function useClassification(
  selection: TextSelection,
  annotationId: string | undefined,
  initialClassification: StoredClassification | null | undefined,
  legacyKnownCategory: string | null | undefined,
  logEvent: LogEvent,
  documentId?: string,
): { result: ClassifyApiResponse | null; loading: boolean; error: boolean } {
  const seedResult = initialClassification
    ? buildStoredResult(initialClassification)
    : legacyKnownCategory
      ? buildSyntheticResult(legacyKnownCategory)
      : null;

  const [result, setResult] = useState<ClassifyApiResponse | null>(seedResult);
  const [loading, setLoading] = useState(!seedResult);
  const [error, setError] = useState(false);

  const { selectedText, context } = selection;

  useEffect(() => {
    if (initialClassification) {
      setResult(buildStoredResult(initialClassification));
      setLoading(false);
      setError(false);
      return;
    }
    if (legacyKnownCategory) {
      setResult(buildSyntheticResult(legacyKnownCategory));
      setLoading(false);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setResult(null);
    setError(false);
    apiPost<ClassifyApiResponse>("/api/classify", {
      selectedText,
      surroundingContext: context,
      annotationId,
    })
      .then((data) => {
        if (cancelled) return;
        setResult(data);
        // Only the real LLM call, never the synthetic/stored seed paths above — this is the
        // one moment category/rankedCategories actually become known for this annotation.
        logEvent(
          "annotation_classified",
          { annotationId, category: data.category, rankedCategories: data.rankedCategories },
          documentId,
        );
      })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedText, context, annotationId, initialClassification, legacyKnownCategory]);

  return { result, loading, error };
}
