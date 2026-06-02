import { useCallback, useRef, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../types";
import { apiPost } from "../lib/api";

type RespondResult = {
  conversationId: string | undefined;
  text: string;
  followUpPrompts: { it: string[]; en: string[] };
};

export type PastInteraction = {
  prompt: string;
  result: RespondResult | null;
  error: boolean;
  category: string;
};

interface RespondState {
  result: RespondResult | null;
  loading: boolean;
  error: boolean;
  submittedPrompt: string | null;
  respondCategory: string | null;
  pastInteractions: PastInteraction[];
}

export interface UseRespondReturn extends RespondState {
  submit: (promptText: string, category: string) => Promise<void>;
  reset: () => void;
}

export function useRespond(
  selection: TextSelection,
  language: Language,
  annotationId?: string,
  initialPastInteractions?: PastInteraction[],
): UseRespondReturn {
  const initLast = initialPastInteractions?.length
    ? initialPastInteractions[initialPastInteractions.length - 1]
    : undefined;
  const initPast = initialPastInteractions?.length
    ? initialPastInteractions.slice(0, -1)
    : [];

  const [result, setResult] = useState<RespondResult | null>(initLast?.result ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initLast?.error ?? false);
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(initLast?.prompt ?? null);
  const [respondCategory, setRespondCategory] = useState<string | null>(initLast?.category ?? null);
  const [pastInteractions, setPastInteractions] = useState<PastInteraction[]>(initPast);
  const conversationIdRef = useRef<string | undefined>(undefined);

  const reset = useCallback(() => {
    setResult(null);
    setSubmittedPrompt(null);
    setRespondCategory(null);
    setError(false);
    setPastInteractions([]);
    conversationIdRef.current = undefined;
  }, []);

  const submit = useCallback(
    async (promptText: string, category: string) => {
      if (submittedPrompt !== null) {
        setPastInteractions((prev) => [
          ...prev,
          { prompt: submittedPrompt, result, error, category: respondCategory ?? "" },
        ]);
      }
      setLoading(true);
      setError(false);
      setSubmittedPrompt(promptText);
      setRespondCategory(category);
      try {
        const data = await apiPost<RespondResult>("/api/respond", {
          selectedText: selection.selectedText,
          surroundingContext: selection.context,
          category,
          prompt: promptText,
          conversationId: conversationIdRef.current,
          annotationId,
          language,
        });
        conversationIdRef.current = data.conversationId;
        setResult(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [selection, language, annotationId, submittedPrompt, result, error, respondCategory],
  );

  return { result, loading, error, submittedPrompt, respondCategory, pastInteractions, submit, reset };
}
