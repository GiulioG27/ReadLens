import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import Skeleton from "react-loading-skeleton";
import type { Language } from "../../types";
import type { UseRespondReturn, PastInteraction } from "../../hooks/useRespond";
import type { UseCustomQuestionReturn } from "../../hooks/useCustomQuestion";
import { onActivationKey } from "../../lib/a11y";
import PromptBadgeList from "./PromptBadgeList";
import CustomQuestionInput from "./CustomQuestionInput";
import { ErrorText, MarkdownText } from "./shared";
import TabBar from "./TabBar";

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
    pastInteractions.length > 0 ? pastInteractions.length - 1 : null,
  );
  const prevLengthRef = useRef(pastInteractions.length);

  useEffect(() => {
    if (pastInteractions.length > prevLengthRef.current) {
      setSelectedPastIndex(null);
    }
    prevLengthRef.current = pastInteractions.length;
  }, [pastInteractions.length]);

  useEffect(() => {
    if (customQ.isOpen) inputRef.current?.focus();
  }, [customQ.isOpen, inputRef]);

  return (
    <>
      {pastInteractions.length > 0 && (
        <TabBar
          tabs={pastInteractions.map((item) => ({ label: item.prompt }))}
          currentLabel={respond.submittedPrompt ?? ""}
          selectedIndex={selectedPastIndex}
          onSelect={setSelectedPastIndex}
        />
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
