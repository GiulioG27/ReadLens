import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { useKeepNoteVisible } from "../hooks/useKeepNoteVisible";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { MarkdownText } from "./LevelTwoPanel/shared";
import type { AnnotationData } from "../types";
import type { LogEvent } from "../hooks/useAnalytics";

// Fallback floors for useKeepNoteVisible's internal-scroll clamp — only hit
// when the note is taller than the viewport itself, so nudging it upward
// alone can't make it fully visible. Even then, keep enough height that the
// note's core content, and (when present) at least one interaction in its
// collapsed form, stays visible above the internal scroll cutoff.
export const MIN_NOTE_HEIGHT = 170;
const MIN_NOTE_HEIGHT_WITH_INTERACTION = 300;

export default function AnnotationNote({
  annotation,
  onClose,
  onDeleteAnnotation,
  onDeleteInteraction,
  onExploreMore,
  logEvent,
  documentId,
  topBoundaryRef,
  selectionLineHeight,
  disablePositioning = false,
  externalMaxHeight,
  onContentChange,
}: {
  annotation: AnnotationData;
  onClose: () => void;
  onDeleteAnnotation: () => void;
  onDeleteInteraction: (interactionId: string) => void;
  onExploreMore: () => void;
  logEvent: LogEvent;
  documentId?: string;
  topBoundaryRef?: RefObject<HTMLElement | null>;
  selectionLineHeight?: number;
  disablePositioning?: boolean;
  externalMaxHeight?: number;
  onContentChange?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const interactionsRef = useRef<HTMLDivElement>(null);
  const savedInteractions = annotation.interactions?.filter((i) => i.savedToNote) ?? [];
  const hasInteractions = savedInteractions.length > 0;
  const [openIds, setOpenIds] = useState<Set<string>>(new Set()); //to allow multiple interactions to be open
  const { shiftY, maxHeight } = useKeepNoteVisible(
    ref,
    contentRef,
    hasInteractions ? interactionsRef : null,
    hasInteractions ? MIN_NOTE_HEIGHT_WITH_INTERACTION : MIN_NOTE_HEIGHT,
    topBoundaryRef,
    selectionLineHeight,
    disablePositioning,
    openIds,
  );
  const effectiveMaxHeight = externalMaxHeight ?? maxHeight;
  const translationRef = useRef<HTMLParagraphElement>(null);
  const [translationOverflows, setTranslationOverflows] = useState(false);
  const [translationOpen, setTranslationOpen] = useState(false);

  // Measure whether the translation text actually overflows the h-16 cutoff
  // (64px). Character count is not a reliable proxy — a long string can fit
  // in two lines at the note's width, while a short one might wrap more.
  // useLayoutEffect fires before paint so the clamped state is applied on the
  // very first frame the user sees.
  useLayoutEffect(() => {
    const el = translationRef.current;
    if (!el) return;
    setTranslationOverflows(el.scrollHeight > 64);
  }, [annotation.minimalResponse.it]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingDeleteInteractionIds, setConfirmingDeleteInteractionIds] =
    useState<Set<string>>(new Set());

  // Gives the user a moment to read the note before the tour points at the
  // toggle for expanding an individual interaction, instead of pointing at
  // it the instant the note opens.
  const [interactionTourReady, setInteractionTourReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setInteractionTourReady(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  // Same idea, but for the "Approfondisci" button: gives the user a moment to
  // look at the interaction they just expanded before the tour points past it.
  const [exploreMoreTourReady, setExploreMoreTourReady] = useState(false);
  const exploreMoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  useEffect(() => {
    return () => {
      if (exploreMoreTimerRef.current)
        clearTimeout(exploreMoreTimerRef.current);
    };
  }, []);

  function toggleInteraction(id: string) {
    onContentChange?.();
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        logEvent(
          "note_interaction_viewed",
          { annotationId: annotation.id, interactionId: id },
          documentId,
        );
        if (exploreMoreTimerRef.current)
          clearTimeout(exploreMoreTimerRef.current);
        exploreMoreTimerRef.current = setTimeout(
          () => setExploreMoreTourReady(true),
          1500,
        );
      }
      return next;
    });
  }

  function setInteractionDeleteConfirming(id: string, value: boolean) {
    setConfirmingDeleteInteractionIds((prev) => {
      const next = new Set(prev);
      if (value) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  return (
    <div
      ref={ref}
      data-annotation-note
      className="w-full"
      style={{ transform: shiftY ? `translateY(${-shiftY}px)` : undefined }}
    >
      <Card className="shadow-sm border border-gray-200 p-0">
        <div
          ref={contentRef}
          className="overflow-hidden"
          // `height`, not `maxHeight`: only an explicit height makes this box a
          // definite containing block, so CardContent's `h-full` below — and in
          // turn the interactions list's `flex-1 min-h-0` — actually has a bound
          // to shrink against. With max-height alone the box stays "auto" for
          // percentage-height resolution, so flex-1 does nothing and the whole
          // card just overflows and gets blindly clipped at the bottom instead
          // of letting only the interactions list scroll internally.
          // A plain pixel height, not `fit-content(Npx)`: that CSS function is
          // only valid as a grid track size, not as a general width/height
          // value (CSS.supports('height', 'fit-content(400px)') is false even
          // in current Chromium) — the browser silently drops the whole
          // declaration. effectiveMaxHeight is already pre-clamped to the
          // note's natural height by the hook, so a definite height here can't
          // stretch the box taller than its actual content.
          style={
            effectiveMaxHeight !== undefined
              ? { height: `${effectiveMaxHeight}px` }
              : undefined
          }
        >
          <CardContent className="p-3 flex flex-col gap-1.5 h-full">
            <div className="shrink-0 flex items-center justify-between gap-2 pb-2 -mt-0.5 -mx-0.5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        className="h-6 w-6 shrink-0 text-gray-400 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                        onClick={onClose}
                        aria-label="Chiudi nota"
                      />
                    }
                  >
                    ✕
                  </TooltipTrigger>
                  <TooltipContent>Chiudi nota</TooltipContent>
                </Tooltip>
                <div className="h-4 w-px bg-gray-200" />
              </div>
              {confirmingDelete ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs text-gray-500 font-sans whitespace-nowrap">
                    Confermi?
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50"
                    onClick={onDeleteAnnotation}
                  >
                    Elimina
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-xs h-7 px-2"
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Annulla
                  </Button>
                </div>
              ) : (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        className="h-6 w-6 inline-flex items-center justify-center rounded-md text-gray-300 hover:text-red-400 hover:bg-red-50 transition-colors"
                        onClick={() => setConfirmingDelete(true)}
                        aria-label="Elimina nota"
                      />
                    }
                  >
                    <Trash2 size={14} />
                  </TooltipTrigger>
                  <TooltipContent>Elimina nota</TooltipContent>
                </Tooltip>
              )}
            </div>
            <div className="shrink-0 flex flex-col gap-1">
              <p className="font-serif text-base font-extrabold text-gray-900 leading-snug truncate">
                "{annotation.selection}"
              </p>
              <div className="mt-0.5">
                <div
                  className={
                    translationOverflows && !translationOpen
                      ? "relative h-16 overflow-hidden"
                      : undefined
                  }
                >
                  <p
                    ref={translationRef}
                    className="font-serif text-[0.95rem] font-bold leading-relaxed"
                    style={{ color: "var(--ann-text)" }}
                  >
                    {annotation.minimalResponse.it}
                  </p>
                  {translationOverflows && !translationOpen && (
                    <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-white to-transparent pointer-events-none" />
                  )}
                </div>
                {translationOverflows && (
                  <button
                    aria-label={translationOpen ? "Riduci" : "Espandi"}
                    className="mt-1 flex items-center gap-0.5 text-[11px] font-medium text-gray-400 hover:text-gray-600 transition-colors"
                    onClick={() => setTranslationOpen((open) => !open)}
                  >
                    {translationOpen ? "Riduci" : "Espandi"}
                    {translationOpen ? (
                      <ChevronUp size={11} />
                    ) : (
                      <ChevronDown size={11} />
                    )}
                  </button>
                )}
              </div>
            </div>
            {hasInteractions && (
              <div className="mt-1 flex-1 min-h-0 flex flex-col border-t border-gray-100 pt-3">
                <p className="shrink-0 px-1.5 pb-2 text-[10px] font-sans font-medium text-gray-400 uppercase tracking-wide">
                  Risposte salvate
                </p>
                <div
                  ref={interactionsRef}
                  className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto"
                >
                  {savedInteractions.map((interaction) => {
                    const isOpen = openIds.has(interaction.id);
                    const isConfirmingDelete =
                      confirmingDeleteInteractionIds.has(interaction.id);
                    return (
                      <div
                        key={interaction.id}
                        className="shrink-0 mx-1.5 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden"
                      >
                        <div className="flex items-start justify-between gap-2 px-2.5 pt-2 pb-1.5">
                          <span className="font-sans text-xs text-gray-600 font-medium leading-snug pr-1">
                            {interaction.prompt}
                          </span>
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[11px] h-6 px-1.5 text-red-600 border-red-200 hover:bg-red-50"
                                onClick={() =>
                                  onDeleteInteraction(interaction.id)
                                }
                              >
                                Rimuovi
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-[11px] h-6 px-1.5"
                                onClick={() =>
                                  setInteractionDeleteConfirming(
                                    interaction.id,
                                    false,
                                  )
                                }
                              >
                                Annulla
                              </Button>
                            </div>
                          ) : (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    className="h-6 w-6 shrink-0 inline-flex items-center justify-center rounded-md text-gray-300 hover:text-red-400 hover:bg-red-100/70 transition-colors"
                                    onClick={() =>
                                      setInteractionDeleteConfirming(
                                        interaction.id,
                                        true,
                                      )
                                    }
                                    aria-label="Rimuovi da nota"
                                  />
                                }
                              >
                                <Trash2 size={13} />
                              </TooltipTrigger>
                              <TooltipContent>Rimuovi da nota</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                        <div className="relative px-2.5">
                          <div
                            className={
                              isOpen ? undefined : "h-16 overflow-hidden"
                            }
                          >
                            <MarkdownText
                              text={interaction.response}
                              className="font-sans text-sm text-gray-800 leading-relaxed pb-1"
                            />
                          </div>
                          {!isOpen && (
                            <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-gray-50 to-transparent pointer-events-none" />
                          )}
                        </div>
                        <button
                          data-tour={
                            interactionTourReady
                              ? "note-interaction-toggle"
                              : undefined
                          }
                          aria-label={
                            isOpen ? "Riduci" : "Espandi per leggere tutto"
                          }
                          className="w-full flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-gray-500 border-t border-gray-200 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                          onClick={() => toggleInteraction(interaction.id)}
                        >
                          {isOpen ? "Riduci" : "Espandi per leggere tutto"}
                          {isOpen ? (
                            <ChevronUp size={13} />
                          ) : (
                            <ChevronDown size={13} />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="shrink-0 flex items-center border-t border-gray-100 pt-2">
              <button
                data-tour={
                  exploreMoreTourReady ? "note-explore-more" : undefined
                }
                onClick={onExploreMore}
                className="w-full mx-1.5 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium text-gray-800 hover:opacity-85 transition-opacity"
                style={{ backgroundColor: "var(--ann-active)" }}
              >
                Approfondisci
                <ChevronDown size={15} />
              </button>
            </div>
          </CardContent>
        </div>
      </Card>
    </div>
  );
}
