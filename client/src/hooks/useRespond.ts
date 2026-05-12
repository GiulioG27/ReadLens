import { useCallback, useRef, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../components/Reader";

type RespondResult = {
  conversationId: string;
  text: string;
  followUpPrompts: { it: string[]; en: string[] };
};

interface RespondState {
  result: RespondResult | null;
  loading: boolean;
  error: boolean;
  submittedPrompt: string | null;
  respondCategory: string | null;
}

export interface UseRespondReturn extends RespondState {
  submit: (promptText: string, category: string) => Promise<void>;
  reset: () => void;
}

export function useRespond(
  selection: TextSelection,
  language: Language,
): UseRespondReturn {
  const [result, setResult] = useState<RespondResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [respondCategory, setRespondCategory] = useState<string | null>(null);
  const conversationIdRef = useRef<string | undefined>(undefined);

  const reset = useCallback(() => {
    setResult(null);
    setSubmittedPrompt(null);
    setRespondCategory(null);
    setError(false);
    conversationIdRef.current = undefined;
  }, []);

  const submit = useCallback(
    async (promptText: string, category: string) => {
      setLoading(true);
      setError(false);
      setSubmittedPrompt(promptText);
      setRespondCategory(category);
      try {
        const res = await fetch("/api/respond", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            selectedText: selection.selectedText,
            surroundingContext: selection.context,
            category,
            prompt: promptText,
            conversationId: conversationIdRef.current,
            language,
          }),
        });
        if (!res.ok) throw new Error(`respond API error ${res.status}`);
        const data: RespondResult = await res.json();
        conversationIdRef.current = data.conversationId;
        setResult(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [selection, language],
  );

  return { result, loading, error, submittedPrompt, respondCategory, submit, reset };
}
