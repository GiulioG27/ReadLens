import { useEffect, useRef, useState } from "react";
import { usePanelScroll } from "../hooks/usePanelScroll";
import { Trash2 } from "lucide-react";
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

export default function AnnotationNote({
  annotation,
  onClose,
  onDeleteAnnotation,
  onDeleteInteraction,
  onExploreMore,
  logEvent,
  documentId,
}: {
  annotation: AnnotationData;
  onClose: () => void;
  onDeleteAnnotation: () => void;
  onDeleteInteraction: (interactionId: string) => void;
  onExploreMore: () => void;
  logEvent: LogEvent;
  documentId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  usePanelScroll(ref);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set()); //to allow multiple interactions to be open
  const [confirmingDelete, setConfirmingDelete] = useState(false);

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
  const exploreMoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (exploreMoreTimerRef.current) clearTimeout(exploreMoreTimerRef.current);
    };
  }, []);

  function toggleInteraction(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        logEvent("note_interaction_viewed", { annotationId: annotation.id, interactionId: id }, documentId);
        if (exploreMoreTimerRef.current) clearTimeout(exploreMoreTimerRef.current);
        exploreMoreTimerRef.current = setTimeout(() => setExploreMoreTourReady(true), 1500);
      }
      return next;
    });
  }

  return (
    <div ref={ref} data-annotation-note className="w-full">
      <Card
        className="shadow-sm border border-gray-200 border-l-4 p-0"
        style={{ borderLeftColor: "var(--ann-active)" }}
      >
        <CardContent className="p-3 flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              {annotation.selection.length <= 60 && (
                <p className="font-serif text-sm italic text-gray-400 leading-snug">
                  "{annotation.selection}"
                </p>
              )}
              <p className="font-serif text-[0.95rem] text-gray-700 leading-relaxed">
                {annotation.minimalResponse.it}
              </p>
            </div>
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
          </div>
          {annotation.interactions && annotation.interactions.length > 0 && (
            <div className="mt-1 flex flex-col border-t border-gray-100 pt-3">
              {annotation.interactions.map((interaction) => {
                const isOpen = openIds.has(interaction.id);
                return (
                  <div
                    key={interaction.id}
                    className="border-b border-gray-100 last:border-b-0"
                  >
                    <div className="flex items-center gap-1 py-2">
                      <button
                        data-tour={interactionTourReady ? "note-interaction-toggle" : undefined}
                        aria-label={isOpen ? "Riduci" : "Espandi"}
                        className="flex-1 flex items-center justify-between gap-2 text-left"
                        onClick={() => toggleInteraction(interaction.id)}
                      >
                        <span className="font-sans text-xs text-gray-500 font-medium leading-snug">
                          {interaction.prompt}
                        </span>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span className="text-gray-400 text-xl shrink-0" />
                            }
                          >
                            {isOpen ? "▾" : "▸"}
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            {isOpen ? "Riduci" : "Espandi"}
                          </TooltipContent>
                        </Tooltip>
                      </button>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              className="shrink-0 text-gray-300 hover:text-red-400 text-xs px-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteInteraction(interaction.id);
                              }}
                              aria-label="Rimuovi da nota"
                            />
                          }
                        >
                          ✕
                        </TooltipTrigger>
                        <TooltipContent>Rimuovi da nota</TooltipContent>
                      </Tooltip>
                    </div>
                    {isOpen && (
                      <MarkdownText
                        text={interaction.response}
                        className="font-sans text-sm text-gray-700 leading-relaxed pb-2"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex justify-between items-center border-t border-gray-100 pt-2">
            <Button
              data-tour={exploreMoreTourReady ? "note-explore-more" : undefined}
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-muted"
              onClick={onExploreMore}
            >
              Approfondisci
            </Button>
            {confirmingDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 font-sans">Confermi?</span>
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
                      aria-label="Elimina nota"
                      className="text-gray-300 hover:text-red-400 transition-colors"
                      onClick={() => setConfirmingDelete(true)}
                    />
                  }
                >
                  <Trash2 size={18} />
                </TooltipTrigger>
                <TooltipContent>Elimina nota</TooltipContent>
              </Tooltip>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
