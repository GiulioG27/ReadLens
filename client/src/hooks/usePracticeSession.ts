import { useCallback, useRef, useState } from "react";
import type { TextSelection } from "./useTextSelection";
import type { Language } from "../components/Reader";

type ChatMessage =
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

export interface UsePracticeSessionReturn extends PracticeSessionState {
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
  const conversationIdRef = useRef<string | undefined>(undefined);
  const keyRef = useRef(0);

  const reset = useCallback(() => {
    conversationIdRef.current = undefined;
    keyRef.current = 0;
    setState(INITIAL_STATE);
  }, []);

  const startExercise = useCallback(
    async (promptText: string, category: string) => {
      conversationIdRef.current = undefined;
      setState({
        phase: "loading-incipit",
        submittedPrompt: promptText,
        incipit: null,
        messages: [],
        error: false,
      });
      try {
        const res = await fetch("/api/exercise", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            selectedText: selection.selectedText,
            surroundingContext: selection.context,
            category,
            prompt: promptText,
            language,
          }),
        });
        if (!res.ok) throw new Error(`exercise API error ${res.status}`);
        const data: { incipit: string; conversationId: string } = await res.json();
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
      setState((prev) => ({
        ...prev,
        phase: "loading-feedback",
        error: false,
        messages: [...prev.messages, { role: "user", text: userAnswer, key: keyRef.current++ }],
      }));
      try {
        const res = await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: conversationIdRef.current,
            userAnswer,
            language,
          }),
        });
        if (!res.ok) throw new Error(`feedback API error ${res.status}`);
        const data: { feedback: string } = await res.json();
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

  return { ...state, startExercise, submitAnswer, reset };
}
