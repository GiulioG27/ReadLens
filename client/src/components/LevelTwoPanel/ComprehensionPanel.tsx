import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Bookmark,
  RefreshCw,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import Skeleton from "react-loading-skeleton";
import type { UseRespondReturn, PastInteraction } from "../../hooks/useRespond";
import type { UseCustomQuestionReturn } from "../../hooks/useCustomQuestion";
import { FollowupBadge } from "./PromptBadgeList";
import { PromptBadge } from "./PromptHistoryRow";
import CustomQuestionInput from "./CustomQuestionInput";
import { AiBadge, ErrorText, FreeQuestionButton, MarkdownText } from "./shared";
import type { LogEvent } from "../../hooks/useAnalytics";

export type PromptType = "suggested" | "followup" | "freeform";

export interface ComprehensionPanelProps {
  respond: UseRespondReturn;
  customQ: UseCustomQuestionReturn;
  suggestedPrompts: { id?: string; label: string }[];
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onPromptSubmit: (text: string, promptType: PromptType) => void;
  pastInteractions: PastInteraction[];
  logEvent: LogEvent;
  annotationId?: string;
  documentId?: string;
  onToggleSave: (interactionId: string, savedToNote: boolean) => Promise<void>;
}

interface TranscriptEntry {
  prompt: string;
  loading: boolean;
  error: boolean;
  text: string | null;
  isCurrent: boolean;
  interactionId?: string;
  savedToNote?: boolean;
}

type Page = { entry: TranscriptEntry; pageNum: number; totalPages: number };

// Must match the h-60 class on the snap container (15rem = 240px at 16px base)
const SNAP_HEIGHT = 240;

export default function ComprehensionPanel({
  respond,
  customQ,
  suggestedPrompts,
  inputRef,
  onPromptSubmit,
  pastInteractions,
  logEvent,
  annotationId,
  documentId,
  onToggleSave,
}: ComprehensionPanelProps) {
  const entries: TranscriptEntry[] = pastInteractions.map((p) => ({
    prompt: p.prompt,
    loading: false,
    error: p.error,
    text: p.result?.text ?? null,
    isCurrent: false,
    interactionId: p.interactionId,
    savedToNote: p.savedToNote,
  }));
  if (respond.submittedPrompt) {
    entries.push({
      prompt: respond.submittedPrompt,
      loading: respond.loading,
      error: respond.error,
      text: respond.result?.text ?? null,
      isCurrent: true,
      interactionId: respond.currentInteractionId,
      savedToNote: respond.currentSavedToNote,
    });
  }

  // Local save state map — keyed by interactionId, initialized from entries.
  // Kept in sync with optimistic toggles; the source of truth is the API.
  const [savedMap, setSavedMap] = useState<Map<string, boolean>>(() => {
    const m = new Map<string, boolean>();
    for (const e of entries) {
      if (e.interactionId != null) m.set(e.interactionId, e.savedToNote ?? false);
    }
    return m;
  });

  // Sync savedMap when entries change (e.g. new answer arrived, interactionId newly set)
  useEffect(() => {
    setSavedMap((prev) => {
      const next = new Map(prev);
      let changed = false;
      for (const e of entries) {
        if (e.interactionId != null && !next.has(e.interactionId)) {
          next.set(e.interactionId, e.savedToNote ?? false);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [respond.currentInteractionId]);

  const handleToggleSave = async (entry: TranscriptEntry) => {
    const id = entry.isCurrent ? respond.currentInteractionId : entry.interactionId;
    if (!id) return;
    const current = savedMap.get(id) ?? false;
    const next = !current;
    setSavedMap((prev) => new Map(prev).set(id, next));
    try {
      if (entry.isCurrent) {
        await respond.toggleCurrentSave();
      } else {
        await onToggleSave(id, next);
      }
    } catch {
      setSavedMap((prev) => new Map(prev).set(id, current));
    }
  };

  // Number of snap slots each entry needs (1 until content is measured)
  const [pageMap, setPageMap] = useState<Map<string, number>>(new Map());
  // Refs to the absolute content div of each entry's page-0 slot, used for measurement
  const contentRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Flat list of snap slots: long entries span multiple slots
  const pages: Page[] = entries.flatMap((entry) => {
    const n = pageMap.get(entry.prompt) ?? 1;
    return Array.from({ length: n }, (_, p) => ({ entry, pageNum: p, totalPages: n }));
  });
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  // Index of the currently visible snap slot (null = last slot)
  const [focusedPageIdx, setFocusedPageIdx] = useState<number | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevSubmittedPromptRef = useRef(respond.submittedPrompt);

  // After every render, measure content heights and update pageMap if counts changed.
  // scrollHeight of an absolute-positioned div reflects its natural height even when
  // the parent slot clips it with overflow-hidden.
  useLayoutEffect(() => {
    const updates = new Map<string, number>();
    contentRefs.current.forEach((el, prompt) => {
      updates.set(prompt, Math.max(1, Math.ceil(el.scrollHeight / SNAP_HEIGHT)));
    });
    setPageMap((prev) => {
      let same = updates.size === prev.size;
      if (same) updates.forEach((v, k) => { if (prev.get(k) !== v) same = false; });
      return same ? prev : new Map(updates);
    });
  });

  useEffect(() => {
    if (respond.submittedPrompt !== prevSubmittedPromptRef.current) {
      prevSubmittedPromptRef.current = respond.submittedPrompt;
      setFocusedPageIdx(null); // null → last slot → new entry
      requestAnimationFrame(() => {
        const container = scrollContainerRef.current;
        if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      });
    }
  }, [respond.submittedPrompt]);

  const currentPageIdx = Math.min(
    focusedPageIdx ?? Math.max(0, pages.length - 1),
    Math.max(0, pages.length - 1),
  );
  const focusedEntry = pages[currentPageIdx]?.entry ?? null;

  const askedSet = new Set([
    ...pastInteractions.map((p) => p.prompt),
    ...(respond.submittedPrompt ? [respond.submittedPrompt] : []),
  ]);

  const cappedFollowups = (respond.result?.followUpPrompts.it ?? [])
    .filter((label) => !askedSet.has(label))
    .slice(0, 3)
    .map((label) => ({ label }));
  const followupsLoading = respond.loading && !respond.isRegenerating;

  const scrollToPage = (pageIdx: number) => {
    const container = scrollContainerRef.current;
    if (!container || pageIdx < 0 || pageIdx >= pages.length) return;
    setFocusedPageIdx(pageIdx);
    container.scrollTo({ top: pageIdx * SNAP_HEIGHT, behavior: "smooth" });
  };

  const handleDefaultClick = (label: string) => {
    const firstPageIdx = pages.findIndex((pg) => pg.entry.prompt === label);
    if (firstPageIdx !== -1) {
      scrollToPage(firstPageIdx);
      const entryIdx = entries.findIndex((e) => e.prompt === label);
      if (entryIdx !== -1 && !entries[entryIdx].isCurrent) {
        logEvent("past_interaction_viewed", { annotationId, interactionIndex: entryIdx }, documentId);
      }
    } else {
      if (respond.loading) return;
      onPromptSubmit(label, "suggested");
    }
  };

  const handleFollowupClick = (text: string) => {
    if (respond.loading) return;
    onPromptSubmit(text, "followup");
  };

  const [regenerateTourReady, setRegenerateTourReady] = useState(false);
  useEffect(() => {
    if (!respond.result || respond.loading) {
      setRegenerateTourReady(false);
      return;
    }
    const timer = setTimeout(() => setRegenerateTourReady(true), 1500);
    return () => clearTimeout(timer);
  }, [respond.result, respond.loading]);

  const hasPages = pages.length > 0;
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const handleScroll = () => {
      const idx = Math.round(container.scrollTop / container.clientHeight);
      if (idx >= 0 && idx < pagesRef.current.length) setFocusedPageIdx(idx);
    };
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [hasPages]);

  useEffect(() => {
    if (customQ.isOpen) inputRef.current?.focus();
  }, [customQ.isOpen, inputRef]);

  const isDefaultPrompt = (label: string) =>
    suggestedPrompts.some((p) => p.label === label);

  return (
    <>
      {suggestedPrompts.length > 0 && (
        <div className="flex w-full flex-row flex-wrap gap-1.5">
          {suggestedPrompts.map((p) => (
            <PromptBadge
              key={p.id ?? p.label}
              label={p.label}
              active={p.label === focusedEntry?.prompt}
              onSelect={() => handleDefaultClick(p.label)}
              className="whitespace-normal"
            />
          ))}
        </div>
      )}

      {pages.length > 0 && (
        <>
          <div
            ref={scrollContainerRef}
            className={`h-60 snap-y snap-mandatory ${pages.length >= 2 ? "overflow-y-scroll" : "overflow-hidden"}`}
          >
            {pages.map(({ entry, pageNum, totalPages }) => (
              <div
                key={`${entry.prompt}-p${pageNum}`}
                className="snap-start snap-always h-full overflow-hidden relative"
              >
                {/* Full entry content, shifted so page N shows the Nth 240px window */}
                <div
                  ref={
                    pageNum === 0
                      ? (el) => {
                          if (el) contentRefs.current.set(entry.prompt, el);
                          else contentRefs.current.delete(entry.prompt);
                        }
                      : undefined
                  }
                  className="absolute inset-x-0 top-0 flex flex-col gap-2"
                  style={{ transform: pageNum > 0 ? `translateY(-${pageNum * SNAP_HEIGHT}px)` : undefined }}
                >
                  {!isDefaultPrompt(entry.prompt) && (
                    <Badge
                      variant="default"
                      className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default w-fit"
                    >
                      {entry.prompt}
                    </Badge>
                  )}

                  {entry.loading && <Skeleton count={3} />}

                  {entry.error && !entry.loading && <ErrorText />}

                  {!entry.loading && !entry.error && entry.text && (
                    <MarkdownText
                      text={entry.text}
                      className="font-sans text-sm text-gray-800 leading-relaxed"
                    />
                  )}

                  {!entry.loading && !entry.error && entry.text && pageNum === totalPages - 1 && (() => {
                    const entryId = entry.isCurrent ? respond.currentInteractionId : entry.interactionId;
                    const isSaved = entryId ? (savedMap.get(entryId) ?? false) : false;
                    const showThumbs = entry.isCurrent && respond.feedbackUIState === "rating";
                    const showInput = entry.isCurrent && respond.feedbackUIState === "input";
                    const showSubmitted = entry.isCurrent && respond.feedbackUIState === "submitted";
                    const showThankYou = entry.isCurrent && respond.feedbackUIState === "thank-you";
                    return (
                      <div className="flex items-center gap-2 w-full">
                        {showThumbs && (
                          <>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    onClick={respond.ratePositive}
                                    className="text-gray-400 hover:text-green-500 transition-colors"
                                  />
                                }
                              >
                                <ThumbsUp size={13} />
                              </TooltipTrigger>
                              <TooltipContent>
                                {respond.ratingContext === "regen" ? "Sì, è migliore" : "Utile"}
                              </TooltipContent>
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
                                <ThumbsDown size={13} />
                              </TooltipTrigger>
                              <TooltipContent>
                                {respond.ratingContext === "regen" ? "No, non è migliore" : "Non utile"}
                              </TooltipContent>
                            </Tooltip>
                          </>
                        )}

                        {showInput && (
                          <>
                            <input
                              autoFocus
                              value={respond.regenerateFeedback}
                              onChange={(e) => respond.setRegenerateFeedback(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") respond.submitFeedback();
                                if (e.key === "Escape") respond.dismissFeedbackField();
                              }}
                              placeholder="Cosa miglioreresti? (opzionale)"
                              className="flex-1 min-w-0 rounded border border-gray-200 bg-white px-2 py-0.5 font-sans text-xs text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300"
                            />
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    onClick={respond.submitFeedback}
                                    className="shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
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
                                    className="shrink-0 text-gray-300 hover:text-gray-500 transition-colors"
                                  />
                                }
                              >
                                <X size={14} />
                              </TooltipTrigger>
                              <TooltipContent>Chiudi</TooltipContent>
                            </Tooltip>
                            <div className="h-3 w-px shrink-0 bg-gray-200" />
                          </>
                        )}

                        {showSubmitted && (
                          <>
                            <span className="flex-1 min-w-0 truncate font-sans text-xs text-gray-400 italic">
                              Feedback salvato — verrà usato per le prossime rigenerazioni.
                            </span>
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    onClick={respond.dismissFeedbackField}
                                    className="shrink-0 text-gray-300 hover:text-gray-500 transition-colors"
                                  />
                                }
                              >
                                <X size={14} />
                              </TooltipTrigger>
                              <TooltipContent>Chiudi</TooltipContent>
                            </Tooltip>
                            <div className="h-3 w-px shrink-0 bg-gray-200" />
                          </>
                        )}

                        {showThankYou && (
                          <span className="flex-1 font-sans text-xs text-gray-400 italic">Grazie per il feedback!</span>
                        )}

                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                onClick={() => handleToggleSave(entry)}
                                disabled={!entryId}
                                className="ml-auto text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-30"
                              />
                            }
                          >
                            <Bookmark size={13} fill={isSaved ? "currentColor" : "none"} />
                          </TooltipTrigger>
                          <TooltipContent>{isSaved ? "Rimuovi dalla nota" : "Salva nella nota"}</TooltipContent>
                        </Tooltip>
                        {entry.isCurrent && (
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
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center">
            <AiBadge />
          </div>
        </>
      )}

      {followupsLoading ? (
        <div className="flex flex-col gap-1">
          <p className="font-sans text-xs text-gray-400">Domande suggerite</p>
          <div className="flex w-full flex-row flex-wrap gap-1.5">
            <Skeleton width={130} height={24} borderRadius={9999} inline />
            <Skeleton width={100} height={24} borderRadius={9999} inline />
            <Skeleton width={150} height={24} borderRadius={9999} inline />
          </div>
        </div>
      ) : (
        cappedFollowups.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="font-sans text-xs text-gray-400">Domande suggerite</p>
            <div className="flex w-full flex-row flex-wrap gap-1.5">
              {cappedFollowups.map((p) => (
                <FollowupBadge
                  key={p.label}
                  label={p.label}
                  active={p.label === focusedEntry?.prompt}
                  onSelect={() => handleFollowupClick(p.label)}
                />
              ))}
            </div>
          </div>
        )
      )}

      <div
        data-tour="suggested-prompts"
        className={customQ.isOpen ? "w-full" : "w-fit"}
      >
        {!customQ.isOpen ? (
          <FreeQuestionButton
            onClick={() => {
              logEvent("free_question_opened", { annotationId }, documentId);
              customQ.open();
            }}
          />
        ) : (
          <CustomQuestionInput
            value={customQ.value}
            canSubmit={customQ.canSubmit}
            inputRef={inputRef}
            onChange={customQ.onChange}
            onSubmit={() => {
              onPromptSubmit(customQ.value.trim(), "freeform");
            }}
            onClose={customQ.close}
          />
        )}
      </div>
    </>
  );
}
