import { useCallback, useRef, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../types";
import { apiPost } from "../lib/api";

export type ChatMessage =
  | { role: "user"; text: string; key: number }
  | { role: "feedback"; text: string; key: number };

type Phase = "idle" | "loading-incipit" | "awaiting-answer" | "loading-feedback";

interface PracticeSessionState {
  phase: Phase;
  submittedPrompt: string | null;
  incipit: string | null;
  messages: ChatMessage[];
  error: boolean;
}

export type PastPracticeSession = {
  prompt: string;
  incipit: string | null;
  messages: ChatMessage[];
  error: boolean;
};

export interface UsePracticeSessionReturn extends PracticeSessionState {
  pastSessions: PastPracticeSession[];
  startExercise: (promptText: string, category: string) => Promise<void>;
  submitAnswer: (userAnswer: string) => Promise<void>;
  reset: () => void;
}

const INITIAL_STATE: PracticeSessionState = {
  phase: "idle",
  submittedPrompt: null,
  incipit: null,
  messages: [],
  error: false,
};

export function usePracticeSession(
  selection: TextSelection,
  language: Language,
): UsePracticeSessionReturn {
  const [state, setState] = useState<PracticeSessionState>(INITIAL_STATE);
  const [pastSessions, setPastSessions] = useState<PastPracticeSession[]>([]);
  const conversationIdRef = useRef<string | undefined>(undefined);
  const keyRef = useRef(0);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const reset = useCallback(() => {
    conversationIdRef.current = undefined;
    keyRef.current = 0;
    setState(INITIAL_STATE);
    setPastSessions([]);
  }, []);

  const startExercise = useCallback(
    async (promptText: string, category: string) => {
      const current = latestStateRef.current;
      if (current.submittedPrompt !== null) {
        setPastSessions((prev) => [
          ...prev,
          { prompt: current.submittedPrompt!, incipit: current.incipit, messages: current.messages, error: current.error },
        ]);
      }
      conversationIdRef.current = undefined;
      setState({
        phase: "loading-incipit",
        submittedPrompt: promptText,
        incipit: null,
        messages: [],
        error: false,
      });
      try {
        const data = await apiPost<{ incipit: string; conversationId: string }>("/api/exercise", {
          selectedText: selection.selectedText,
          surroundingContext: selection.context,
          category,
          prompt: promptText,
          language,
        });
        conversationIdRef.current = data.conversationId;
        setState((prev) => ({ ...prev, phase: "awaiting-answer", incipit: data.incipit }));
      } catch {
        setState((prev) => ({ ...prev, phase: "idle", error: true }));
      }
    },
    [selection, language],
  );

  const submitAnswer = useCallback(
    async (userAnswer: string) => {
      if (!conversationIdRef.current) return;
      setState((prev) => ({
        ...prev,
        phase: "loading-feedback",
        error: false,
        messages: [...prev.messages, { role: "user", text: userAnswer, key: keyRef.current++ }],
      }));
      try {
        const data = await apiPost<{ feedback: string }>("/api/feedback", {
          conversationId: conversationIdRef.current,
          userAnswer,
          language,
        });
        setState((prev) => ({
          ...prev,
          phase: "awaiting-answer",
          messages: [...prev.messages, { role: "feedback", text: data.feedback, key: keyRef.current++ }],
        }));
      } catch {
        setState((prev) => ({ ...prev, phase: "awaiting-answer", error: true }));
      }
    },
    [language],
  );

  return { ...state, pastSessions, startExercise, submitAnswer, reset };
}
