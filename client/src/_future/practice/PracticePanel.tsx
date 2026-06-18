import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import Skeleton from "react-loading-skeleton";
import type { UsePracticeSessionReturn } from "./usePracticeSession";
import type { UsePracticePromptsReturn } from "./usePracticePrompts";
import { onActivationKey } from "../../lib/a11y";
import PromptBadgeList from "../../components/LevelTwoPanel/PromptBadgeList";
import CustomQuestionInput from "../../components/LevelTwoPanel/CustomQuestionInput";
import { ErrorText, MarkdownText } from "../../components/LevelTwoPanel/shared";
import TabBar from "../../components/LevelTwoPanel/TabBar";

const MIN_ANSWER_LENGTH = 3;

function PromptListSkeleton() {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Skeleton width={180} height={26} borderRadius={9999} inline />
      <Skeleton width={150} height={26} borderRadius={9999} inline />
      <Skeleton width={200} height={26} borderRadius={9999} inline />
    </div>
  );
}

interface PracticePanelProps {
  practice: UsePracticeSessionReturn;
  practicePromptsData: UsePracticePromptsReturn;
  altPromptsData: UsePracticePromptsReturn;
  practiceInputRef: React.RefObject<HTMLTextAreaElement>;
  onPromptSelect: (text: string) => void;
  onNewActivity: () => void;
}

export default function PracticePanel({
  practice,
  practicePromptsData,
  altPromptsData,
  practiceInputRef,
  onPromptSelect,
  onNewActivity,
}: PracticePanelProps) {
  const [answer, setAnswer] = useState("");
  const [followUpInputOpen, setFollowUpInputOpen] = useState(false);
  const [showAlternativePrompts, setShowAlternativePrompts] = useState(false);
  const [selectedPastIndex, setSelectedPastIndex] = useState<number | null>(null);

  useEffect(() => {
    setSelectedPastIndex(null);
  }, [practice.pastSessions.length]);

  useEffect(() => {
    if (practice.phase === "idle") {
      setAnswer("");
      setFollowUpInputOpen(false);
      setShowAlternativePrompts(false);
    }
    if (practice.phase === "loading-incipit") setShowAlternativePrompts(false);
  }, [practice.phase]);

  useEffect(() => {
    const lastMsg = practice.messages[practice.messages.length - 1];
    if (lastMsg?.role === "feedback") setFollowUpInputOpen(false);
  }, [practice.messages]);

  useEffect(() => {
    if (practice.phase === "awaiting-answer" && practice.messages.length === 0) {
      practiceInputRef.current?.focus();
    }
  }, [practice.phase, practiceInputRef]);

  useEffect(() => {
    if (followUpInputOpen) practiceInputRef.current?.focus();
  }, [followUpInputOpen, practiceInputRef]);

  return (
    <>
      {practice.pastSessions.length > 0 && (
        <TabBar
          tabs={practice.pastSessions.map((s) => ({ label: s.prompt }))}
          currentLabel={practice.submittedPrompt ?? ""}
          selectedIndex={selectedPastIndex}
          onSelect={setSelectedPastIndex}
        />
      )}

      {selectedPastIndex !== null ? (
        <>
          <div>
            <Badge variant="default" className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default">
              {practice.pastSessions[selectedPastIndex].prompt}
            </Badge>
          </div>
          {practice.pastSessions[selectedPastIndex].incipit && (
            <MarkdownText
              text={practice.pastSessions[selectedPastIndex].incipit!}
              className="font-sans text-sm text-gray-800 leading-relaxed"
            />
          )}
          {practice.pastSessions[selectedPastIndex].error && <ErrorText />}
          {practice.pastSessions[selectedPastIndex].messages.length > 0 && (
            <div className="flex flex-col gap-2">
              {practice.pastSessions[selectedPastIndex].messages.map((msg) =>
                msg.role === "user" ? (
                  <div key={msg.key} className="flex justify-end">
                    <p className="font-sans text-xs text-gray-800 bg-gray-100 rounded-lg px-3 py-1.5 max-w-[85%]">
                      {msg.text}
                    </p>
                  </div>
                ) : (
                  <div key={msg.key} className="flex justify-start">
                    <MarkdownText
                      text={msg.text}
                      className="font-sans text-sm text-gray-800 leading-relaxed"
                    />
                  </div>
                )
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {practice.phase === "idle" && (
            practicePromptsData.loading ? (
              <PromptListSkeleton />
            ) : practicePromptsData.error ? (
              <ErrorText />
            ) : (
              <PromptBadgeList
                prompts={practicePromptsData.result?.prompts.it ?? []}
                onSelect={onPromptSelect}
              />
            )
          )}

          {practice.phase !== "idle" && practice.submittedPrompt && (
            <>
              <div>
                <Badge variant="default" className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default">
                  {practice.submittedPrompt}
                </Badge>
              </div>

              {practice.phase === "loading-incipit" && <Skeleton count={2} />}

              {practice.incipit && (
                <MarkdownText
                  text={practice.incipit}
                  className="font-sans text-sm text-gray-800 leading-relaxed"
                />
              )}

              {practice.messages.length > 0 && (
                <div className="flex flex-col gap-2">
                  {practice.messages.map((msg) =>
                    msg.role === "user" ? (
                      <div key={msg.key} className="flex justify-end">
                        <p className="font-sans text-xs text-gray-800 bg-gray-100 rounded-lg px-3 py-1.5 max-w-[85%]">
                          {msg.text}
                        </p>
                      </div>
                    ) : (
                      <div key={msg.key} className="flex justify-start">
                        <MarkdownText
                          text={msg.text}
                          className="font-sans text-sm text-gray-800 leading-relaxed"
                        />
                      </div>
                    )
                  )}
                </div>
              )}

              {practice.phase === "loading-feedback" && <Skeleton count={2} />}

              {practice.error && practice.phase !== "loading-feedback" && (
                <ErrorText />
              )}

              {practice.phase === "awaiting-answer" && (practice.messages.length === 0 || followUpInputOpen) && (
                <CustomQuestionInput
                  value={answer}
                  canSubmit={answer.trim().length >= MIN_ANSWER_LENGTH}
                  inputRef={practiceInputRef}
                  placeholder="Scrivi qui…"
                  onChange={setAnswer}
                  onSubmit={() => {
                    const trimmed = answer.trim();
                    if (trimmed.length >= MIN_ANSWER_LENGTH) {
                      setAnswer("");
                      practice.submitAnswer(trimmed);
                    }
                  }}
                  onClose={practice.messages.length === 0 ? practice.reset : () => setFollowUpInputOpen(false)}
                />
              )}

              {practice.phase === "awaiting-answer" && practice.messages.length > 0 && !followUpInputOpen && (
                <>
                  <div className="flex flex-row flex-wrap gap-1.5">
                    <Badge
                      variant="outline"
                      role="button"
                      tabIndex={0}
                      onClick={() => setFollowUpInputOpen(true)}
                      onKeyDown={onActivationKey(() => setFollowUpInputOpen(true))}
                      className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                    >
                      Ci riprovo / Non ho capito qualcosa
                    </Badge>
                    {!showAlternativePrompts && (
                      <Badge
                        variant="outline"
                        role="button"
                        tabIndex={0}
                        onClick={() => { setShowAlternativePrompts(true); onNewActivity(); }}
                        onKeyDown={onActivationKey(() => { setShowAlternativePrompts(true); onNewActivity(); })}
                        className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                      >
                        Nuova attività
                      </Badge>
                    )}
                  </div>

                  {showAlternativePrompts && (
                    altPromptsData.loading ? (
                      <PromptListSkeleton />
                    ) : altPromptsData.error ? (
                      <ErrorText />
                    ) : (
                      <PromptBadgeList
                        prompts={(altPromptsData.result?.prompts.it ?? []).filter(
                          (p) => p.label !== practice.submittedPrompt,
                        )}
                        onSelect={onPromptSelect}
                      />
                    )
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
