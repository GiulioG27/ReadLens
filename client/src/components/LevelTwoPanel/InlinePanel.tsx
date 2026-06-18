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
import { ErrorText } from "./shared";

export default function LevelTwoPanel({
  selection,
  annotationId,
  onClose,
  initialPastInteractions,
  initialClassification,
}: {
  selection: TextSelection;
  annotationId?: string;
  onClose: () => void;
  initialPastInteractions?: PastInteraction[];
  initialClassification?: StoredClassification | null;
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
  );
  const respond = useRespond(selection, annotationId, initialPastInteractions);
  const customQ = useCustomQuestion();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const activeCategory = selectedCategory ?? result?.category;

  useEffect(() => {
    if (result && selectedCategory === null) setSelectedCategory(result.category);
  }, [result, selectedCategory]);

  usePanelScroll(panelRef);

  useClickOutside(panelRef, onClose);

  const hasAnswerForCurrentCategory =
    respond.result !== null && activeCategory === respond.respondCategory;

  const showSuggestedPrompts = !respond.submittedPrompt || !hasAnswerForCurrentCategory;

  const handlePromptSubmit = (promptText: string) => {
    if (!activeCategory) return;
    customQ.close();
    respond.submit(promptText, activeCategory);
  };

  return (
    <div
      ref={panelRef}
      className="w-full"
      onMouseDown={(e) => {
        // Prevent mousedown from collapsing the text selection; textarea is exempt so it can receive focus
        if (!(e.target instanceof HTMLTextAreaElement)) e.preventDefault();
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
                showSuggestedPrompts={showSuggestedPrompts}
                hasAnswerForCurrentCategory={hasAnswerForCurrentCategory}
                inputRef={inputRef}
                onPromptSubmit={handlePromptSubmit}
                pastInteractions={respond.pastInteractions}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
