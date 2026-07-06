import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ACTIONS, EVENTS, STATUS } from "react-joyride";
import type { EventData, Props as JoyrideProps, Step } from "react-joyride";
import type { LogEvent } from "./useAnalytics";

export type TourSignal =
  | "translation_shown"
  | "panel_opened"
  | "prompt_clicked"
  | "panel_closed"
  | "note_opened"
  | "note_interaction_viewed"
  | "explore_more_clicked";

export interface UseGuidedTourArgs {
  enabled: boolean; // must stay false until auth/hasSeenWalkthrough is resolved
  logEvent: LogEvent;
}

export interface UseGuidedTourReturn {
  run: boolean;
  stepIndex: number;
  steps: Step[];
  joyrideProps: Pick<JoyrideProps, "continuous" | "onEvent" | "options" | "locale">;
  reportSignal: (signal: TourSignal, payload?: { annotationId?: string }) => void;
}

const STEP = {
  SELECT: 0,
  EXPAND: 1,
  PANEL_INTRO: 2,
  CLASSIFY: 3,
  SUGGESTED_PROMPT: 4,
  ANSWER_BOOKMARK_INFO: 5,
  ANSWER_REGENERATE_INFO: 6,
  FOLLOWUP_INFO: 7,
  FREE_QUESTION: 8,
  NOTE_SAVED: 9,
  NOTE_INTRO: 10,
  NOTE_EXPAND_INTERACTION: 11,
  REOPEN_FROM_NOTE: 12,
} as const;

// Gives the user a moment to actually read the translation before the tooltip moves on.
const TRANSLATION_READ_DELAY_MS = 1400;

// Joyride shows its own centered loading spinner (independent of hideOverlay) for as
// long as `waiting` is true, i.e. for the entire target-polling phase. Every real wait
// in this tour resolves well under a minute (the longest targetWaitTimeout is 20s), so
// a delay this long means the spinner never actually gets a chance to render.
const LOADER_DELAY_MS = 60000;

export function useGuidedTour({ enabled, logEvent }: UseGuidedTourArgs): UseGuidedTourReturn {
  const [run, setRun] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [annotationId, setAnnotationId] = useState<string | null>(null);

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);
  const stepIndexRef = useRef(stepIndex);
  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  const translationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (translationTimerRef.current) clearTimeout(translationTimerRef.current);
    };
  }, []);

  // Marking the flag happens at tour start, not completion — an abandoned tour must
  // never reincarnate on a later session just because it was never finished.
  const startedRef = useRef(false);
  useEffect(() => {
    if (!enabled || startedRef.current) return;
    startedRef.current = true;
    setStepIndex(STEP.SELECT);
    setRun(true);
    logEvent("walkthrough_started");
    fetch("/api/participants/walkthrough-seen", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
  }, [enabled, logEvent]);

  const reportSignal = useCallback(
    (signal: TourSignal, payload?: { annotationId?: string }) => {
      if (!runRef.current) return;
      const current = stepIndexRef.current;
      switch (signal) {
        case "translation_shown":
          if (current === STEP.SELECT && translationTimerRef.current === null) {
            translationTimerRef.current = setTimeout(() => {
              translationTimerRef.current = null;
              setStepIndex(STEP.EXPAND);
            }, TRANSLATION_READ_DELAY_MS);
          }
          break;
        case "panel_opened":
          // The real annotation row already exists by the time the panel first opens
          // (the minimal translation that gates "expand" already created/found it), so
          // this keeps the dynamic NOTE_SAVED target accurate well before the panel
          // closes — needed now that FREE_QUESTION can advance via its own Next button,
          // ahead of panel_closed.
          if (payload?.annotationId) setAnnotationId(payload.annotationId);
          // Accept this from SELECT too: a user can click "espandi" before the
          // translation_shown timer above has advanced SELECT -> EXPAND. Without this,
          // panel_opened is silently dropped (current is still SELECT), then the stale
          // timer fires afterwards and moves to EXPAND once its target — the popover
          // button — has already been replaced by the panel, permanently stranding the
          // tour on a missing target.
          if (current === STEP.SELECT || current === STEP.EXPAND) {
            if (translationTimerRef.current) {
              clearTimeout(translationTimerRef.current);
              translationTimerRef.current = null;
            }
            setStepIndex(STEP.PANEL_INTRO);
          }
          break;
        case "prompt_clicked":
          // Fires synchronously with the click, in the same batch that hides the
          // suggested-prompts list (loading state mounts in its place). Moving the
          // step index here — rather than waiting for the answer to finish loading —
          // means Joyride never re-renders against a step whose target just vanished.
          if (current === STEP.SUGGESTED_PROMPT) setStepIndex(STEP.ANSWER_BOOKMARK_INFO);
          break;
        case "panel_closed":
          if (current === STEP.FREE_QUESTION) {
            if (payload?.annotationId) setAnnotationId(payload.annotationId);
            setStepIndex(STEP.NOTE_SAVED);
          }
          break;
        case "note_opened":
          if (current === STEP.NOTE_SAVED) setStepIndex(STEP.NOTE_INTRO);
          break;
        case "note_interaction_viewed":
          if (current === STEP.NOTE_EXPAND_INTERACTION) setStepIndex(STEP.REOPEN_FROM_NOTE);
          break;
        case "explore_more_clicked":
          if (current === STEP.REOPEN_FROM_NOTE) {
            setRun(false);
            logEvent("walkthrough_completed", { stepIndex: current });
          }
          break;
      }
    },
    [logEvent],
  );

  const onEvent = useCallback(
    (data: EventData) => {
      const { action, index, status, type } = data;
      if (status === STATUS.FINISHED || status === STATUS.SKIPPED) {
        setRun(false);
        logEvent(
          status === STATUS.SKIPPED ? "walkthrough_skipped" : "walkthrough_completed",
          { stepIndex: index },
        );
        return;
      }
      // Only steps that actually render Next/Back buttons should move the tour this way.
      // Buttonless steps are advanced exclusively by reportSignal, from real app-state
      // changes — and they must stay that way: TARGET_NOT_FOUND's `action` field is
      // whatever Joyride's *last real* button click was, not necessarily anything to do
      // with the current step. For a long, signal-gated wait (e.g. NOTE_SAVED's 20s) that
      // stale action survives untouched, so honoring it here caused a missing target to
      // silently cascade-skip every remaining buttonless step and finish the tour outright.
      const hasButtons = (data.step?.buttons?.length ?? 0) > 0;
      if (
        hasButtons &&
        (type === EVENTS.STEP_AFTER || type === EVENTS.TARGET_NOT_FOUND) &&
        (action === ACTIONS.NEXT || action === ACTIONS.PREV)
      ) {
        setStepIndex(index + (action === ACTIONS.PREV ? -1 : 1));
      }
    },
    [logEvent],
  );

  const steps = useMemo<Step[]>(() => {
    const noteTarget = annotationId
      ? `[data-annotation-id~="${annotationId}"]`
      : '[data-tour="first-paragraph"]';
    const rawSteps: Step[] = [
      {
        target: '[data-tour="first-paragraph"]',
        placement: "right",
        content: "Seleziona una parola o una frase nel testo: ricevi subito una traduzione.",
        buttons: [],
      },
      {
        target: '[data-tour="popover-expand"]',
        content: "Clicca qui per approfondire ed esplorare il significato in dettaglio.",
        buttons: [],
      },
      {
        target: '[data-tour="panel-intro"]',
        content:
          "Questo è il pannello di esplorazione: qui puoi approfondire il significato della tua selezione.",
        buttons: ["back", "primary"],
      },
      {
        target: '[data-tour="category-dropdown"]',
        content:
          "Il sistema classifica automaticamente la selezione in una categoria. Puoi correggerla cliccando qui, se non è quella giusta.",
        buttons: ["back", "primary"],
        // Classification is an LLM call — give it generous room to finish before the
        // target is declared missing (the default 1000ms is far too short).
        targetWaitTimeout: 15000,
      },
      {
        target: '[data-tour="suggested-prompts"]',
        content:
          "In base alla categoria ti verranno proposti degli aspetti che potresti voler approfondire, prova a cliccare uno dei bottoni!",
        buttons: [],
      },
      {
        // Same deferred-attribute pattern as the regenerate button right after it (they sit
        // in the same per-answer action row, gated by the same regenerateTourReady flag).
        // hideOverlay: same reasoning as regenerate-button below — don't drag attention away
        // from the answer with a dimmed spotlight the instant it appears.
        target: '[data-tour="save-note-button"]',
        content: "Se la risposta ti sembra utile, salvala nella tua nota cliccando qui.",
        buttons: ["back", "primary"],
        targetWaitTimeout: 15000,
        hideOverlay: true,
      },
      {
        // The regenerate button doesn't exist until the answer finishes loading, and its
        // data-tour attribute is itself deferred by ~1.5s after that (ComprehensionPanel's
        // regenerateTourReady) so the user gets a moment to actually read the answer first.
        // hideOverlay: a dimmed spotlight cutout around the button would still drag visual
        // attention away from the answer the moment it appears — this should just point a
        // tooltip at the button, not seize focus the way a spotlight does.
        target: '[data-tour="regenerate-button"]',
        content:
          "Le risposte sono generate dall'intelligenza artificiale: se non ti convince, puoi rigenerarla cliccando qui.",
        buttons: ["back", "primary"],
        targetWaitTimeout: 15000,
        hideOverlay: true,
      },
      {
        // cappedFollowups comes from the same respond.result the regenerate/bookmark buttons
        // above already gate on, so by the time the user reaches this step it's resolved.
        // buttons: a real Next/Back is a safety net — if the model returns zero follow-ups
        // for this interaction, the target never renders, and the existing TARGET_NOT_FOUND +
        // button-driven fallback in onEvent lets the tour continue instead of stalling.
        target: '[data-tour="followup-prompts"]',
        content:
          "Anche qui l'intelligenza artificiale ti suggerisce alcune domande utili per continuare ad approfondire l'argomento.",
        buttons: ["back", "primary"],
        targetWaitTimeout: 5000,
      },
      {
        // hideOverlay: the dimming overlay covers the whole page outside the spotlight
        // and absorbs every click there (independent of overlayClickAction, which only
        // controls what happens to that absorbed click) — that would make the panel's
        // own close button, which sits outside this small badge's spotlight, unclickable.
        // buttons: a real Next lets the user dismiss this step explicitly instead of it
        // lingering forever; closing the panel directly (panel_closed) still also works.
        target: '[data-tour="free-question-badge"]',
        content: "Puoi anche fare una domanda libera in qualsiasi momento, scrivendola qui.",
        buttons: ["back", "primary"],
        hideOverlay: true,
      },
      {
        // targetWaitTimeout: Next on FREE_QUESTION can land here before the panel has
        // actually closed (the paragraph is still mid-split, so this target doesn't exist
        // yet) — Joyride just waits quietly, same pattern as CLASSIFY/regenerate above.
        // hideOverlay: while waiting for a missing target, Joyride's overlay still renders
        // full-page with NO spotlight cutout at all (it only carves one out once the target
        // is actually found) — without hideOverlay that dimming layer blocks every click,
        // including the panel's own close button, deadlocking the user since closing the
        // panel is exactly what makes this step's target appear.
        target: noteTarget,
        content:
          "La tua interazione è stata salvata automaticamente come nota: la trovi evidenziata nel testo. Clicca sul testo evidenziato per riaprirla.",
        buttons: [],
        targetWaitTimeout: 20000,
        hideOverlay: true,
      },
      {
        // A dedicated pause step, mirroring PANEL_INTRO: gives the user a moment to look
        // at the note itself before pointing at the interaction toggle inside it.
        // targetWaitTimeout: a bit of headroom above the default 1000ms — this step is
        // entered the instant note_opened fires, and the note's own render/layout can
        // occasionally lag just past that.
        target: "[data-annotation-note]",
        content: "Ecco la tua nota: qui trovi salvata l'interazione che hai appena fatto.",
        buttons: ["back", "primary"],
        targetWaitTimeout: 5000,
      },
      {
        target: '[data-tour="note-interaction-toggle"]',
        content: "Clicca per espandere e rivedere questa interazione.",
        buttons: [],
        // The target's data-tour attribute is deliberately attached ~1.5s
        // after the note opens, giving the user a moment to read it first —
        // the default 1000ms wait would declare the target missing too soon.
        // hideOverlay: while the target is missing, Joyride's overlay renders
        // full-page with no spotlight cutout at all — without hideOverlay the
        // entire page would flash dark for that whole 1.5s, the opposite of
        // a calm reading pause.
        targetWaitTimeout: 5000,
        hideOverlay: true,
      },
      {
        // Same deferred-attribute pattern as above: the explore-more button's data-tour
        // is attached ~1.5s after the interaction is expanded, giving the user a moment
        // to actually look at the result before the tour points past it.
        // hideOverlay: same reasoning as note-interaction-toggle above.
        target: '[data-tour="note-explore-more"]',
        content: "Clicca su \"Approfondisci\" per riaprire il pannello e continuare l'esplorazione.",
        buttons: [],
        targetWaitTimeout: 5000,
        hideOverlay: true,
      },
    ];
    // loaderDelay: applied uniformly here, not inline above — Joyride shows its own
    // centered spinner for as long as it's polling for a target, regardless of
    // hideOverlay (that prop only suppresses the dimming overlay, not this). Every real
    // wait in this tour resolves in well under LOADER_DELAY_MS, so the spinner never
    // actually gets a chance to render.
    return rawSteps.map((s) => ({ loaderDelay: LOADER_DELAY_MS, ...s }));
  }, [annotationId]);

  const joyrideProps = useMemo(
    () => ({
      continuous: true,
      onEvent,
      // skipScroll: the app already scrolls the level-two panel into view itself
      // (usePanelScroll); Joyride's own scroll-to-target fights that and yanks the page
      // so the target sits at the very top of the viewport, hiding everything above it.
      // overlayClickAction: false — an accidental click on the dimmed backdrop must not
      // do anything. The default ('close') leaves Joyride in a closed-but-mounted state
      // where the tooltip/spotlight vanish but the full-page dimming overlay stays up
      // with pointer-events enabled, blocking the rest of the page.
      options: { skipBeacon: true, skipScroll: true, overlayClickAction: false as const },
      locale: { back: "Indietro", close: "Chiudi", last: "Fine", next: "Avanti", skip: "Salta" },
    }),
    [onEvent],
  );

  return { run, stepIndex, steps, joyrideProps, reportSignal };
}
