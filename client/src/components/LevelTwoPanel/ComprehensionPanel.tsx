import { useEffect, useRef, useState } from "react";
import { RefreshCw, Send, ThumbsDown, ThumbsUp, X } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import Skeleton from "react-loading-skeleton";
import type { UseRespondReturn, PastInteraction } from "../../hooks/useRespond";
import type { UseCustomQuestionReturn } from "../../hooks/useCustomQuestion";
import { onActivationKey } from "../../lib/a11y";
import PromptBadgeList from "./PromptBadgeList";
import CustomQuestionInput from "./CustomQuestionInput";
import { ErrorText, MarkdownText } from "./shared";
import TabBar from "./TabBar";
import type { LogEvent } from "../../hooks/useAnalytics";

export type PromptType = "suggested" | "followup" | "freeform";

interface ComprehensionPanelProps {
  respond: UseRespondReturn;
  customQ: UseCustomQuestionReturn;
  suggestedPrompts: { id?: string; label: string }[];
  showSuggestedPrompts: boolean;
  hasAnswerForCurrentCategory: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onPromptSubmit: (text: string, promptType: PromptType) => void;
  pastInteractions: PastInteraction[];
  logEvent: LogEvent;
  annotationId?: string;
  documentId?: string;
}

export default function ComprehensionPanel({
  respond,
  customQ,
  suggestedPrompts,
  showSuggestedPrompts,
  hasAnswerForCurrentCategory,
  inputRef,
  onPromptSubmit,
  pastInteractions,
  logEvent,
  annotationId,
  documentId,
}: ComprehensionPanelProps) {
  const [selectedPastIndex, setSelectedPastIndex] = useState<number | null>(
    null,
  );
  const prevLengthRef = useRef(pastInteractions.length);

  useEffect(() => {
    if (pastInteractions.length > prevLengthRef.current) {
      setSelectedPastIndex(null);
    }
    prevLengthRef.current = pastInteractions.length;
  }, [pastInteractions.length]);

  // Gives the user a moment to read the answer before the tour points at the
  // regenerate button, instead of pointing at it the instant it appears.
  const [regenerateTourReady, setRegenerateTourReady] = useState(false);
  useEffect(() => {
    if (!respond.result || respond.loading) {
      setRegenerateTourReady(false);
      return;
    }
    const timer = setTimeout(() => setRegenerateTourReady(true), 1500);
    return () => clearTimeout(timer);
  }, [respond.result, respond.loading]);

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
          onSelect={(index) => {
            if (index !== null) {
              logEvent("past_interaction_viewed", { annotationId, interactionIndex: index }, documentId);
            }
            setSelectedPastIndex(index);
          }}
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
              <ErrorText />
            ) : (
              <MarkdownText
                text={pastInteractions[selectedPastIndex].result?.text ?? ""}
              />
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

          {respond.error && !respond.loading && <ErrorText />}

          {respond.result && !respond.loading && (
            <div className="flex flex-col">
              <MarkdownText
                text={respond.result.text}
                className="font-sans text-sm text-gray-800 leading-relaxed"
              />
              <div className="flex justify-end mt-1">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        data-tour={regenerateTourReady ? "regenerate-button" : undefined}
                        onClick={respond.regenerate}
                        className="text-gray-400 hover:text-gray-500 transition-colors"
                      />
                    }
                  >
                    <RefreshCw size={13} />
                  </TooltipTrigger>
                  <TooltipContent>Rigenera risposta</TooltipContent>
                </Tooltip>
              </div>
            </div>
          )}

          {respond.feedbackUIState !== "hidden" && (
            <div className="flex flex-col gap-1.5 rounded-md border border-gray-100 bg-gray-50 px-3 py-2">
              {respond.feedbackUIState === "input" && (
                <div className="flex flex-col gap-1.5">
                  <p className="font-sans text-xs text-gray-400">
                    Il tuo feedback influenzerà le prossime rigenerazioni.
                  </p>
                  <div className="flex items-end gap-1.5">
                    <textarea
                      value={respond.regenerateFeedback}
                      onChange={(e) =>
                        respond.setRegenerateFeedback(e.target.value)
                      }
                      placeholder="Cosa miglioreresti? (opzionale)"
                      rows={2}
                      className="w-full resize-none rounded-md border border-gray-200 bg-white px-3 py-2 font-sans text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300"
                    />
                    <div className="flex flex-col gap-1 shrink-0 mb-2">
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              onClick={respond.submitFeedback}
                              className="text-gray-400 hover:text-gray-600 transition-colors"
                            />
                          }
                        >
                          <Send size={13} />
                        </TooltipTrigger>
                        <TooltipContent>Invia feedback</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              onClick={respond.dismissFeedbackField}
                              className="text-gray-300 hover:text-gray-500 transition-colors"
                            />
                          }
                        >
                          <X size={14} />
                        </TooltipTrigger>
                        <TooltipContent>Chiudi</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                </div>
              )}

              {respond.feedbackUIState === "submitted" && (
                <div className="flex items-center justify-between">
                  <p className="font-sans text-xs text-gray-400 italic">
                    Feedback salvato — verrà usato nella prossima rigenerazione.
                  </p>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          onClick={respond.dismissFeedbackField}
                          className="shrink-0 ml-2 text-gray-300 hover:text-gray-500 transition-colors"
                        />
                      }
                    >
                      <X size={14} />
                    </TooltipTrigger>
                    <TooltipContent>Chiudi</TooltipContent>
                  </Tooltip>
                </div>
              )}

              {respond.feedbackUIState === "rating" && (
                <div className="flex items-center justify-between">
                  <p className="font-sans text-xs text-gray-400">
                    La nuova risposta è migliore?
                  </p>
                  <div className="flex gap-2">
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            onClick={respond.ratePositive}
                            className="text-gray-400 hover:text-green-500 transition-colors"
                          />
                        }
                      >
                        <ThumbsUp size={14} />
                      </TooltipTrigger>
                      <TooltipContent>Sì, è migliore</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            onClick={respond.rateNegative}
                            className="text-gray-400 hover:text-red-400 transition-colors"
                          />
                        }
                      >
                        <ThumbsDown size={14} />
                      </TooltipTrigger>
                      <TooltipContent>No, non è migliore</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showSuggestedPrompts && !respond.loading && (
        <div data-tour="suggested-prompts">
          <PromptBadgeList
            prompts={suggestedPrompts}
            onSelect={(text) => onPromptSubmit(text, "suggested")}
          />
        </div>
      )}

      {respond.result && !respond.loading && hasAnswerForCurrentCategory && (
        <PromptBadgeList
          prompts={respond.result.followUpPrompts.it.map((label) => ({
            label,
          }))}
          onSelect={(text) => onPromptSubmit(text, "followup")}
        />
      )}

      {!respond.loading && (
        // The target stays on this wrapper, not the Badge, so the tour's
        // FREE_QUESTION step keeps a stable anchor when the badge is swapped
        // for the input on click (otherwise its target vanishes mid-step).
        // w-fit when closed: this div is a flex column child, which would
        // otherwise stretch to the panel's full width (the Badge itself has
        // w-fit, but a plain wrapper div doesn't) and make the tour's
        // spotlight cover a wide empty strip instead of hugging the badge.
        // w-full when open: CustomQuestionInput's textarea needs the parent
        // to actually provide a width for its own w-full to resolve against.
        <div
          data-tour="free-question-badge"
          className={customQ.isOpen ? "w-full" : "w-fit"}
        >
          {!customQ.isOpen ? (
            <Badge
              variant="outline"
              role="button"
              tabIndex={0}
              onClick={() => {
                logEvent("free_question_opened", { annotationId }, documentId);
                customQ.open();
              }}
              onKeyDown={onActivationKey(() => {
                logEvent("free_question_opened", { annotationId }, documentId);
                customQ.open();
              })}
              className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
            >
              Ho un&apos;altra domanda…
            </Badge>
          ) : (
            <CustomQuestionInput
              value={customQ.value}
              canSubmit={customQ.canSubmit}
              inputRef={inputRef}
              onChange={customQ.onChange}
              onSubmit={() => onPromptSubmit(customQ.value.trim(), "freeform")}
              onClose={customQ.close}
            />
          )}
        </div>
      )}
    </>
  );
}
