import { useEffect, useRef, useState } from "react";
import { usePanelScroll } from "../../hooks/usePanelScroll";
import { Card, CardContent } from "@/components/ui/card";
import Skeleton from "react-loading-skeleton";
import type { TextSelection } from "../../hooks/useTextSelection";
import { useClassification } from "../../hooks/useClassification";
import type { StoredClassification } from "../../hooks/useClassification";
import { useRespond } from "../../hooks/useRespond";
import type { PastInteraction } from "../../hooks/useRespond";
import { useCustomQuestion } from "../../hooks/useCustomQuestion";
import { useClickOutside } from "../../hooks/useClickOutside";
import PanelHeader from "./PanelHeader";
import ComprehensionPanel from "./ComprehensionPanel";
import type { PromptType } from "./ComprehensionPanel";
import { ErrorText } from "./shared";
import type { LogEvent } from "../../hooks/useAnalytics";

export default function LevelTwoPanel({
  selection,
  annotationId,
  onClose,
  initialPastInteractions,
  initialClassification,
  logEvent,
  documentId,
  onToggleSave,
}: {
  selection: TextSelection;
  annotationId?: string;
  onClose: () => void;
  initialPastInteractions?: PastInteraction[];
  initialClassification?: StoredClassification | null;
  logEvent: LogEvent;
  documentId?: string;
  onToggleSave: (interactionId: string, savedToNote: boolean) => Promise<void>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const legacyKnownCategory = initialPastInteractions?.length
    ? initialPastInteractions[initialPastInteractions.length - 1].category
    : null;
  const { result, loading, error: classifyError } = useClassification(
    selection,
    annotationId,
    initialClassification,
    legacyKnownCategory,
    logEvent,
    documentId,
  );
  const respond = useRespond(selection, annotationId, initialPastInteractions, logEvent, documentId);
  const customQ = useCustomQuestion();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const activeCategory = selectedCategory ?? result?.category;

  useEffect(() => {
    if (result && selectedCategory === null) setSelectedCategory(result.category);
  }, [result, selectedCategory]);

  usePanelScroll(panelRef);

  useClickOutside(panelRef, onClose);

  const handlePromptSubmit = (promptText: string, promptType: PromptType) => {
    if (!activeCategory) return;
    customQ.close();
    logEvent(
      "prompt_clicked",
      { annotationId, promptType, promptText, category: activeCategory },
      documentId,
    );
    respond.submit(promptText, activeCategory);
  };

  return (
    <div
      ref={panelRef}
      className="w-full"
      data-tour="panel-intro"
      onMouseDown={(e) => {
        // Prevent mousedown from collapsing the text selection; inputs are exempt so they can
        // receive focus, and answer text is exempt so it can be selected/copied.
        const target = e.target as HTMLElement;
        if (
          !(target instanceof HTMLTextAreaElement) &&
          !(target instanceof HTMLInputElement) &&
          !target.closest("[data-copyable-text]")
        ) {
          e.preventDefault();
        }
      }}
      onMouseUp={(e) => e.stopPropagation()}
    >
      <Card className="shadow-md p-0 overflow-visible">
        <CardContent className="p-4 flex flex-col gap-3">
          {loading && (
            <div className="flex flex-col gap-2">
              <Skeleton width={160} height={22} borderRadius={9999} />
              <div className="flex flex-wrap gap-1.5">
                <Skeleton width={130} height={26} borderRadius={9999} inline />
                <Skeleton width={110} height={26} borderRadius={9999} inline />
                <Skeleton width={150} height={26} borderRadius={9999} inline />
              </div>
            </div>
          )}

          {classifyError && <ErrorText />}

          {result && activeCategory && (
            <>
              <PanelHeader
                activeCategory={activeCategory}
                rankedCategories={result.rankedCategories}
                onCategoryChange={setSelectedCategory}
                onCloseOrBack={onClose}
              />

              <ComprehensionPanel
                respond={respond}
                customQ={customQ}
                suggestedPrompts={result.prompts["it"]?.[activeCategory] ?? []}
                promptsByCategory={result.prompts["it"] ?? {}}
                inputRef={inputRef}
                onPromptSubmit={handlePromptSubmit}
                pastInteractions={respond.pastInteractions}
                logEvent={logEvent}
                annotationId={annotationId}
                documentId={documentId}
                onToggleSave={onToggleSave}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
