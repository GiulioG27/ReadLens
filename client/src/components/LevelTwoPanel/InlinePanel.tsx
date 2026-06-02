import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import Skeleton from "react-loading-skeleton";
import type { TextSelection } from "../../hooks/useTextSelection";
import type { Language } from "../../types";
import { useClassification } from "../../hooks/useClassification";
import { useRespond } from "../../hooks/useRespond";
import type { PastInteraction } from "../../hooks/useRespond";
import { useCustomQuestion } from "../../hooks/useCustomQuestion";
import { usePracticePrompts } from "../../hooks/usePracticePrompts";
import { usePracticeSession } from "../../hooks/usePracticeSession";
import { useClickOutside } from "../../hooks/useClickOutside";
import PanelHeader from "./PanelHeader";
import ComprehensionPanel from "./ComprehensionPanel";
import PracticePanel from "./PracticePanel";
import { ErrorText } from "./shared";
import type { Mode } from "./shared";

export default function LevelTwoPanel({
  selection,
  language,
  annotationId,
  onClose,
  initialMode,
  initialPastInteractions,
}: {
  selection: TextSelection;
  language: Language;
  annotationId?: string;
  onClose: () => void;
  initialMode?: Mode;
  initialPastInteractions?: PastInteraction[];
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const practiceInputRef = useRef<HTMLTextAreaElement>(null);

  const { result, loading, error: classifyError } = useClassification(selection, language);
  const respond = useRespond(selection, language, annotationId, initialPastInteractions);
  const customQ = useCustomQuestion();
  const practice = usePracticeSession(selection, language);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(initialMode ?? "comprehension");
  const [practiceEnabled, setPracticeEnabled] = useState(initialMode === "practice");
  const [altPracticeEnabled, setAltPracticeEnabled] = useState(false);

  const activeCategory = selectedCategory ?? result?.category;

  const practicePromptsData = usePracticePrompts(
    selection,
    activeCategory ?? null,
    practiceEnabled,
  );

  const altPromptsData = usePracticePrompts(
    selection,
    activeCategory ?? null,
    altPracticeEnabled,
    practice.submittedPrompt ? [practice.submittedPrompt] : undefined,
  );

  useEffect(() => {
    if (result && selectedCategory === null) setSelectedCategory(result.category);
  }, [result, selectedCategory]);

  useEffect(() => {
    if (practice.phase === "idle") setAltPracticeEnabled(false);
  }, [practice.phase]);

  useEffect(() => {
    if (!panelRef.current) return;
    const HEADER_HEIGHT = 64;
    const MARGIN = 8;
    const panelRect = panelRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    if (panelRect.top < HEADER_HEIGHT) {
      window.scrollBy({ top: panelRect.top - HEADER_HEIGHT - MARGIN, behavior: "smooth" });
      return;
    }

    if (panelRect.bottom > viewportHeight - MARGIN) {
      const scrollNeeded = panelRect.bottom - viewportHeight + MARGIN;
      // The sibling <p> before the panel wrapper contains the highlighted selection.
      const prevPara = panelRef.current.parentElement?.previousElementSibling;
      let maxAllowed = scrollNeeded;
      if (prevPara) {
        const prevRect = prevPara.getBoundingClientRect();
        maxAllowed = Math.max(0, prevRect.top - HEADER_HEIGHT - MARGIN);
      }
      if (maxAllowed > 0) {
        window.scrollBy({ top: Math.min(scrollNeeded, maxAllowed), behavior: "smooth" });
      }
    }
  }, []);

  useClickOutside(panelRef, onClose);

  const hasAnswerForCurrentCategory =
    respond.result !== null && activeCategory === respond.respondCategory;

  const showSuggestedPrompts = !respond.submittedPrompt || !hasAnswerForCurrentCategory;

  const handlePromptSubmit = (promptText: string) => {
    if (!activeCategory) return;
    customQ.close();
    respond.submit(promptText, activeCategory);
  };

  const handleModeSwitch = () => {
    const next: Mode = mode === "comprehension" ? "practice" : "comprehension";
    setMode(next);
    if (next === "practice") setPracticeEnabled(true);
  };

  const handleCloseOrBack = () => {
    if (mode === "practice" && practice.submittedPrompt !== null) practice.reset();
    else onClose();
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

          {classifyError && <ErrorText language={language} />}

          {result && activeCategory && (
            <>
              <PanelHeader
                mode={mode}
                language={language}
                activeCategory={activeCategory}
                rankedCategories={result.rankedCategories}
                onCategoryChange={setSelectedCategory}
                onModeSwitch={handleModeSwitch}
                onCloseOrBack={handleCloseOrBack}
              />

              {mode === "comprehension" && (
                <ComprehensionPanel
                  language={language}
                  respond={respond}
                  customQ={customQ}
                  suggestedPrompts={result.prompts[language]?.[activeCategory] ?? []}
                  showSuggestedPrompts={showSuggestedPrompts}
                  hasAnswerForCurrentCategory={hasAnswerForCurrentCategory}
                  inputRef={inputRef}
                  onPromptSubmit={handlePromptSubmit}
                  pastInteractions={respond.pastInteractions}
                />
              )}

              {mode === "practice" && (
                <PracticePanel
                  language={language}
                  practice={practice}
                  practicePromptsData={practicePromptsData}
                  altPromptsData={altPromptsData}
                  practiceInputRef={practiceInputRef}
                  onPromptSelect={(text) => {
                    if (activeCategory) practice.startExercise(text, activeCategory);
                  }}
                  onNewActivity={() => setAltPracticeEnabled(true)}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
