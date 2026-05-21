import { useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useClickOutside } from "../hooks/useClickOutside";
import type { AnnotationData, Language } from "../types";

export default function AnnotationNote({
  annotation,
  language,
  onClose,
  onDeleteAnnotation,
  onDeleteInteraction,
  onExploreMore,
}: {
  annotation: AnnotationData;
  language: Language;
  onClose: () => void;
  onDeleteAnnotation?: () => void;
  onDeleteInteraction?: (interactionId: string) => void;
  onExploreMore?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, onClose);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  function toggleInteraction(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <div ref={ref} className="w-full">
      <Card className="shadow-md p-0">
        <CardContent className="p-4 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <p className="font-sans text-sm text-gray-700 leading-relaxed">
                <span className="font-semibold">Meaning:</span>{" "}
                {annotation.minimalResponse.en}
              </p>
              <p className="font-sans text-sm text-gray-700 leading-relaxed">
                <span className="font-semibold">Traduzione:</span>{" "}
                {annotation.minimalResponse.it}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0 text-gray-400"
              onClick={onClose}
            >
              ✕
            </Button>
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
                        className="flex-1 flex items-center justify-between gap-2 text-left"
                        onClick={() => toggleInteraction(interaction.id)}
                      >
                        <span className="font-sans text-xs text-gray-500 font-medium leading-snug">
                          {interaction.prompt}
                        </span>
                        <span className="text-gray-400 text-xl shrink-0">
                          {isOpen ? "▾" : "▸"}
                        </span>
                      </button>
                      {onDeleteInteraction && (
                        <button
                          className="shrink-0 text-gray-300 hover:text-red-400 text-xs px-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteInteraction(interaction.id);
                          }}
                          aria-label="Delete interaction"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {isOpen && (
                      <p className="font-sans text-sm text-gray-700 leading-relaxed pb-2">
                        {interaction.response}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {(onExploreMore || onDeleteAnnotation) && (
            <div className="flex justify-between items-center border-t border-gray-100 pt-2">
              {onExploreMore ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-muted"
                  onClick={onExploreMore}
                >
                  {language === "it" ? "Esplora di più" : "Explore more"}
                </Button>
              ) : (
                <span />
              )}
              {onDeleteAnnotation && (
                <button
                  className="font-sans text-xs text-gray-300 hover:text-red-400"
                  onClick={onDeleteAnnotation}
                >
                  {language === "it" ? "Elimina nota" : "Delete note"}
                </button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
