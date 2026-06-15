import { useCallback, useRef, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import { apiPost } from "../lib/api";

type RespondResult = {
  conversationId: string | undefined;
  interactionId: string | undefined;
  text: string;
  followUpPrompts: { it: string[] };
};

export type PastInteraction = {
  prompt: string;
  result: RespondResult | null;
  error: boolean;
  category: string;
};

export type FeedbackUIState = "hidden" | "input" | "submitted" | "rating";

interface RespondState {
  result: RespondResult | null;
  loading: boolean;
  error: boolean;
  submittedPrompt: string | null;
  respondCategory: string | null;
  pastInteractions: PastInteraction[];
  regenerateFeedback: string;
  feedbackUIState: FeedbackUIState;
}

export interface UseRespondReturn extends RespondState {
  submit: (promptText: string, category: string) => Promise<void>;
  reset: () => void;
  regenerate: () => Promise<void>;
  setRegenerateFeedback: (v: string) => void;
  submitFeedback: () => void;
  ratePositive: () => void;
  rateNegative: () => void;
  dismissFeedbackField: () => void;
}

export function useRespond(
  selection: TextSelection,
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
  const [regenerateFeedback, setRegenerateFeedback] = useState<string>("");
  const [feedbackUIState, setFeedbackUIState] = useState<FeedbackUIState>("hidden");
  const conversationIdRef = useRef<string | undefined>(undefined);
  const interactionIdRef = useRef<string | undefined>(undefined);

  const reset = useCallback(() => {
    setResult(null);
    setSubmittedPrompt(null);
    setRespondCategory(null);
    setError(false);
    setPastInteractions([]);
    setRegenerateFeedback("");
    setFeedbackUIState("hidden");
    conversationIdRef.current = undefined;
    interactionIdRef.current = undefined;
  }, []);

  const dismissFeedbackField = useCallback(() => setFeedbackUIState("hidden"), []);
  const submitFeedback = useCallback(() => setFeedbackUIState("submitted"), []);
  const ratePositive = useCallback(() => setFeedbackUIState("hidden"), []);
  const rateNegative = useCallback(() => {
    setRegenerateFeedback("");
    setFeedbackUIState("input");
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
      setRegenerateFeedback("");
      setFeedbackUIState("hidden");
      interactionIdRef.current = undefined;
      try {
        const data = await apiPost<RespondResult>("/api/respond", {
          selectedText: selection.selectedText,
          surroundingContext: selection.context,
          category,
          prompt: promptText,
          conversationId: conversationIdRef.current,
          annotationId,
        });
        conversationIdRef.current = data.conversationId;
        interactionIdRef.current = data.interactionId;
        setResult(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [selection, annotationId, submittedPrompt, result, error, respondCategory],
  );

  const regenerate = useCallback(async () => {
    if (loading || !submittedPrompt || !respondCategory) return;
    const previousAnswer = result?.text ?? "";
    const feedbackSnapshot = regenerateFeedback;

    setFeedbackUIState("hidden");
    conversationIdRef.current = undefined;
    setLoading(true);
    setError(false);
    try {
      const data = await apiPost<RespondResult>("/api/respond", {
        selectedText: selection.selectedText,
        surroundingContext: selection.context,
        category: respondCategory,
        prompt: submittedPrompt,
        interactionId: interactionIdRef.current,
        previousAnswer,
        userFeedback: feedbackSnapshot || undefined,
      });
      conversationIdRef.current = data.conversationId;
      interactionIdRef.current = data.interactionId;
      setResult(data);
      setFeedbackUIState("rating");
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [loading, selection, submittedPrompt, respondCategory, result, regenerateFeedback]);

  return {
    result, loading, error, submittedPrompt, respondCategory, pastInteractions,
    regenerateFeedback, feedbackUIState,
    submit, reset, regenerate, setRegenerateFeedback,
    submitFeedback, ratePositive, rateNegative, dismissFeedbackField,
  };
}
