import { useCallback, useEffect, useRef, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { LogEvent } from "./useAnalytics";
import { apiPost, apiPatch } from "../lib/api";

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
  savedToNote: boolean;
  interactionId?: string;
};

export type FeedbackUIState = "hidden" | "input" | "submitted" | "rating" | "thank-you";
export type RatingContext = "initial" | "regen" | "reopened_note";

interface RespondState {
  result: RespondResult | null;
  loading: boolean;
  error: boolean;
  submittedPrompt: string | null;
  respondCategory: string | null;
  pastInteractions: PastInteraction[];
  regenerateFeedback: string;
  feedbackUIState: FeedbackUIState;
  ratingContext: RatingContext;
  isRegenerating: boolean;
  currentInteractionId: string | undefined;
  currentSavedToNote: boolean;
}

export interface UseRespondReturn extends RespondState {
  submit: (promptText: string, category: string) => Promise<void>;
  reset: () => void;
  regenerate: () => Promise<void>;
  regeneratePast: (params: { interactionId: string; prompt: string; category: string; previousAnswer: string | null }) => Promise<void>;
  setRegenerateFeedback: (v: string) => void;
  submitFeedback: () => void;
  ratePositive: () => void;
  rateNegative: () => void;
  dismissFeedbackField: () => void;
  toggleCurrentSave: () => Promise<void>;
  regeneratingPastId: string | null;
  currentRating: "positive" | "negative" | null;
}

export function useRespond(
  selection: TextSelection,
  annotationId?: string,
  initialPastInteractions?: PastInteraction[],
  logEvent?: LogEvent,
  documentId?: string,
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
  const [feedbackUIState, setFeedbackUIState] = useState<FeedbackUIState>(
    initLast?.result ? "rating" : "hidden",
  );
  const [ratingContext, setRatingContext] = useState<RatingContext>(
    initLast?.result ? "reopened_note" : "initial",
  );
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [currentInteractionId, setCurrentInteractionId] = useState<string | undefined>(
    initLast?.interactionId,
  );
  const [currentSavedToNote, setCurrentSavedToNote] = useState<boolean>(
    initLast?.savedToNote ?? false,
  );
  const [regeneratingPastId, setRegeneratingPastId] = useState<string | null>(null);
  const [currentRating, setCurrentRating] = useState<"positive" | "negative" | null>(null);
  const conversationIdRef = useRef<string | undefined>(undefined);
  const interactionIdRef = useRef<string | undefined>(initLast?.interactionId);

  const reset = useCallback(() => {
    setResult(null);
    setSubmittedPrompt(null);
    setRespondCategory(null);
    setError(false);
    setPastInteractions([]);
    setRegenerateFeedback("");
    setFeedbackUIState("hidden");
    setRatingContext("initial");
    setIsRegenerating(false);
    setCurrentInteractionId(undefined);
    setCurrentSavedToNote(false);
    setCurrentRating(null);
    conversationIdRef.current = undefined;
    interactionIdRef.current = undefined;
  }, []);

  const dismissFeedbackField = useCallback(() => setFeedbackUIState("hidden"), []);
  const submitFeedback = useCallback(() => {
    logEvent?.(
      "answer_feedback_submitted",
      { interactionId: interactionIdRef.current, feedbackText: regenerateFeedback, context: ratingContext },
      documentId,
    );
    setFeedbackUIState("submitted");
  }, [logEvent, documentId, regenerateFeedback, ratingContext]);
  useEffect(() => {
    if (feedbackUIState !== "thank-you") return;
    const timer = setTimeout(() => setFeedbackUIState("hidden"), 2500);
    return () => clearTimeout(timer);
  }, [feedbackUIState]);

  const ratePositive = useCallback(() => {
    if (currentRating === "positive") {
      setCurrentRating(null);
      setFeedbackUIState("rating");
      return;
    }
    logEvent?.(
      "answer_rated",
      { interactionId: interactionIdRef.current, rating: "positive", context: ratingContext },
      documentId,
    );
    setCurrentRating("positive");
    setFeedbackUIState("thank-you");
  }, [logEvent, documentId, currentRating, ratingContext]);
  const rateNegative = useCallback(() => {
    if (currentRating === "negative") {
      setCurrentRating(null);
      setFeedbackUIState("rating");
      return;
    }
    logEvent?.(
      "answer_rated",
      { interactionId: interactionIdRef.current, rating: "negative", context: ratingContext },
      documentId,
    );
    setCurrentRating("negative");
    setRegenerateFeedback("");
    setFeedbackUIState("input");
  }, [logEvent, documentId, currentRating, ratingContext]);

  const regeneratePast = useCallback(
    async (params: { interactionId: string; prompt: string; category: string; previousAnswer: string | null }): Promise<void> => {
      if (regeneratingPastId !== null) return;
      const { interactionId, prompt, category, previousAnswer } = params;
      setRegeneratingPastId(interactionId);
      logEvent?.("regenerate_clicked", { interactionId, isPast: true }, documentId);
      try {
        const data = await apiPost<RespondResult>("/api/respond", {
          selectedText: selection.selectedText,
          surroundingContext: selection.context,
          category,
          prompt,
          interactionId,
          previousAnswer: previousAnswer ?? undefined,
        });
        setPastInteractions((prev) =>
          prev.map((p) =>
            p.interactionId === interactionId ? { ...p, result: data, error: false } : p,
          ),
        );
      } catch {
        setPastInteractions((prev) =>
          prev.map((p) =>
            p.interactionId === interactionId ? { ...p, error: true } : p,
          ),
        );
      } finally {
        setRegeneratingPastId(null);
      }
    },
    [regeneratingPastId, selection, logEvent, documentId],
  );

  const toggleCurrentSave = useCallback(async () => {
    if (!interactionIdRef.current) return;
    const newValue = !currentSavedToNote;
    setCurrentSavedToNote(newValue);
    try {
      await apiPatch(`/api/interactions/${interactionIdRef.current}/saved`, { savedToNote: newValue });
    } catch (err) {
      setCurrentSavedToNote(!newValue);
      throw err;
    }
  }, [currentSavedToNote]);

  const submit = useCallback(
    async (promptText: string, category: string) => {
      if (submittedPrompt !== null) {
        setPastInteractions((prev) => [
          ...prev,
          {
            prompt: submittedPrompt,
            result,
            error,
            category: respondCategory ?? "",
            savedToNote: currentSavedToNote,
            interactionId: interactionIdRef.current,
          },
        ]);
      }
      setLoading(true);
      setError(false);
      setSubmittedPrompt(promptText);
      setRespondCategory(category);
      setRegenerateFeedback("");
      setFeedbackUIState("hidden");
      setCurrentRating(null);
      setCurrentSavedToNote(false);
      setCurrentInteractionId(undefined);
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
        setCurrentInteractionId(data.interactionId);
        setResult(data);
        setFeedbackUIState("rating");
        setRatingContext("initial");
        if (data.interactionId) {
          logEvent?.(
            "interaction_created",
            { annotationId, interactionId: data.interactionId },
            documentId,
          );
        }
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [selection, annotationId, submittedPrompt, result, error, respondCategory, currentSavedToNote, logEvent, documentId],
  );

  const regenerate = useCallback(async () => {
    if (loading || !submittedPrompt || !respondCategory) return;
    const previousAnswer = result?.text ?? "";
    const feedbackSnapshot = regenerateFeedback;

    logEvent?.(
      "regenerate_clicked",
      { interactionId: interactionIdRef.current, hadFeedback: !!feedbackSnapshot },
      documentId,
    );

    setFeedbackUIState("hidden");
    setCurrentRating(null);
    setIsRegenerating(true);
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
      setCurrentInteractionId(data.interactionId);
      setResult(data);
      setFeedbackUIState("rating");
      setRatingContext("regen");
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setIsRegenerating(false);
    }
  }, [loading, selection, submittedPrompt, respondCategory, result, regenerateFeedback, logEvent, documentId]);

  return {
    result, loading, error, submittedPrompt, respondCategory, pastInteractions,
    regenerateFeedback, feedbackUIState, ratingContext, isRegenerating,
    currentInteractionId, currentSavedToNote,
    regeneratingPastId, currentRating,
    submit, reset, regenerate, regeneratePast, setRegenerateFeedback,
    submitFeedback, ratePositive, rateNegative, dismissFeedbackField, toggleCurrentSave,
  };
}
