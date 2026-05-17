import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Skeleton from "react-loading-skeleton";
import type { Language } from "../../types";
import type { UseRespondReturn, PastInteraction } from "../../hooks/useRespond";
import type { UseCustomQuestionReturn } from "../../hooks/useCustomQuestion";
import { useTabScroller } from "../../hooks/useTabScroller";
import { onActivationKey } from "../../lib/a11y";
import PromptBadgeList from "./PromptBadgeList";
import CustomQuestionInput from "./CustomQuestionInput";
import { ErrorText, MarkdownText } from "./shared";

function truncatePrompt(text: string, max = 22) {
  return text.length > max ? text.slice(0, max) + "…" : text;
}

interface ComprehensionPanelProps {
  language: Language;
  respond: UseRespondReturn;
  customQ: UseCustomQuestionReturn;
  suggestedPrompts: { id?: string; label: string }[];
  showSuggestedPrompts: boolean;
  hasAnswerForCurrentCategory: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onPromptSubmit: (text: string) => void;
  pastInteractions: PastInteraction[];
}

export default function ComprehensionPanel({
  language,
  respond,
  customQ,
  suggestedPrompts,
  showSuggestedPrompts,
  hasAnswerForCurrentCategory,
  inputRef,
  onPromptSubmit,
  pastInteractions,
}: ComprehensionPanelProps) {
  const [selectedPastIndex, setSelectedPastIndex] = useState<number | null>(
    null,
  );
  const {
    containerRef,
    canScrollLeft,
    canScrollRight,
    updateScrollState,
    scrollTabs,
  } = useTabScroller(pastInteractions.length);

  useEffect(() => {
    setSelectedPastIndex(null);
  }, [pastInteractions.length]);

  useEffect(() => {
    if (customQ.isOpen) inputRef.current?.focus();
  }, [customQ.isOpen, inputRef]);

  return (
    <>
      {pastInteractions.length > 0 && (
        <div className="flex items-center gap-1 pb-0.5">
          {canScrollLeft && (
            <button
              onClick={() => scrollTabs("left")}
              className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-default"
            >
              <ChevronLeft className="h-3 w-3" />
            </button>
          )}
          <div
            ref={containerRef}
            onScroll={updateScrollState}
            className="flex gap-1 overflow-x-scroll flex-1 [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: "none" }}
          >
            {pastInteractions.map((item, i) => (
              <button
                key={i}
                onClick={() => setSelectedPastIndex(i)}
                title={item.prompt}
                className={`shrink-0 px-2.5 py-1 text-xs rounded-t-md border border-b-0 max-w-[120px] truncate transition-colors ${
                  selectedPastIndex === i
                    ? "bg-background text-foreground border-border"
                    : "bg-muted text-muted-foreground border-transparent hover:border-border hover:bg-muted/80"
                }`}
              >
                {truncatePrompt(item.prompt)}
              </button>
            ))}
            <button
              onClick={() => setSelectedPastIndex(null)}
              title={respond.submittedPrompt ?? ""}
              className={`shrink-0 px-2.5 py-1 text-xs rounded-t-md border border-b-0 max-w-[120px] truncate transition-colors ${
                selectedPastIndex === null
                  ? "bg-background text-foreground border-border"
                  : "bg-muted text-muted-foreground border-transparent hover:border-border hover:bg-muted/80"
              }`}
            >
              {respond.submittedPrompt
                ? truncatePrompt(respond.submittedPrompt)
                : "…"}
            </button>
          </div>
          {canScrollRight && (
            <button
              onClick={() => scrollTabs("right")}
              className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-default"
            >
              <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {selectedPastIndex !== null ? (
        <>
          <div>
            <Badge
              variant="default"
              className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default"
            >
              {pastInteractions[selectedPastIndex].prompt}
            </Badge>
          </div>
          <div className="font-sans text-sm text-gray-800 leading-relaxed">
            {pastInteractions[selectedPastIndex].error ? (
              <ErrorText language={language} />
            ) : (
              <MarkdownText text={pastInteractions[selectedPastIndex].result?.text ?? ""} />
            )}
          </div>
        </>
      ) : (
        <>
          {respond.submittedPrompt && (respond.loading || respond.result) && (
            <div>
              <Badge
                variant="default"
                className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default"
              >
                {respond.submittedPrompt}
              </Badge>
            </div>
          )}

          {respond.loading && <Skeleton count={3} />}

          {respond.error && !respond.loading && (
            <ErrorText language={language} />
          )}

          {respond.result && !respond.loading && (
            <MarkdownText
              text={respond.result.text}
              className="font-sans text-sm text-gray-800 leading-relaxed"
            />
          )}
        </>
      )}

      {showSuggestedPrompts && !respond.loading && (
        <PromptBadgeList prompts={suggestedPrompts} onSelect={onPromptSubmit} />
      )}

      {respond.result && !respond.loading && hasAnswerForCurrentCategory && (
        <PromptBadgeList
          prompts={respond.result.followUpPrompts[language].map((label) => ({
            label,
          }))}
          onSelect={onPromptSubmit}
        />
      )}

      {!respond.loading &&
        (!customQ.isOpen ? (
          <Badge
            variant="outline"
            role="button"
            tabIndex={0}
            onClick={customQ.open}
            onKeyDown={onActivationKey(customQ.open)}
            className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
          >
            {language === "it"
              ? "Ho un'altra domanda…"
              : "I have a different question…"}
          </Badge>
        ) : (
          <CustomQuestionInput
            language={language}
            value={customQ.value}
            canSubmit={customQ.canSubmit}
            inputRef={inputRef}
            onChange={customQ.onChange}
            onSubmit={() => onPromptSubmit(customQ.value.trim())}
            onClose={customQ.close}
          />
        ))}
    </>
  );
}
