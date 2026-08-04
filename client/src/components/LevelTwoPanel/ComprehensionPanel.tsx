import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Quote,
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
import { AiBadge, ErrorText, FreeQuestionButton, InlineMarkdown, MarkdownText } from "./shared";
import type { LogEvent } from "../../hooks/useAnalytics";

export type PromptType = "suggested" | "followup" | "freeform";

export interface ComprehensionPanelProps {
  respond: UseRespondReturn;
  customQ: UseCustomQuestionReturn;
  suggestedPrompts: { id?: string; label: string }[];
  promptsByCategory: Record<string, { id?: string; label: string }[]>;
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
  category: string;
}

type Page = { entry: TranscriptEntry; pageNum: number; totalPages: number };

// Height of one snap slot in px — must stay in sync with SNAP_HEIGHT used in scrollToPage.
const SNAP_HEIGHT = 240;

export default function ComprehensionPanel({
  respond,
  customQ,
  suggestedPrompts,
  promptsByCategory,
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
    loading: p.interactionId === respond.regeneratingPastId,
    error: p.error,
    text: p.result?.text ?? null,
    isCurrent: false,
    interactionId: p.interactionId,
    savedToNote: p.savedToNote,
    category: p.category,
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
      category: respond.respondCategory ?? "",
    });
  }

  const [savedMap, setSavedMap] = useState<Map<string, boolean>>(() => {
    const m = new Map<string, boolean>();
    for (const e of entries) {
      if (e.interactionId != null)
        m.set(e.interactionId, e.savedToNote ?? false);
    }
    return m;
  });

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

  const [pastFeedback, setPastFeedback] = useState<{
    id: string;
    state: "hidden" | "input" | "submitted" | "rating" | "thank-you";
    feedback: string;
  } | null>(null);

  useEffect(() => {
    if (
      pastFeedback?.state !== "thank-you" &&
      pastFeedback?.state !== "submitted"
    )
      return;
    const timer = setTimeout(() => setPastFeedback(null), 2500);
    return () => clearTimeout(timer);
  }, [pastFeedback?.state]);

  const [ratingMap, setRatingMap] = useState<
    Map<string, "positive" | "negative">
  >(new Map());

  useEffect(() => {
    if (!respond.regeneratingPastId) return;
    setRatingMap((prev) => {
      const next = new Map(prev);
      next.delete(respond.regeneratingPastId!);
      return next;
    });
  }, [respond.regeneratingPastId]);

  const handlePastRatePositive = (id: string) => {
    if (ratingMap.get(id) === "positive") {
      setRatingMap((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
      if (pastFeedback?.id === id) setPastFeedback(null);
      return;
    }
    logEvent(
      "answer_rated",
      { interactionId: id, rating: "positive", context: "past" },
      documentId,
    );
    setRatingMap((prev) => new Map(prev).set(id, "positive"));
    setPastFeedback({ id, state: "thank-you", feedback: "" });
  };
  const handlePastRateNegative = (id: string) => {
    if (ratingMap.get(id) === "negative") {
      setRatingMap((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
      if (pastFeedback?.id === id) setPastFeedback(null);
      return;
    }
    logEvent(
      "answer_rated",
      { interactionId: id, rating: "negative", context: "past" },
      documentId,
    );
    setRatingMap((prev) => new Map(prev).set(id, "negative"));
    setPastFeedback({ id, state: "input", feedback: "" });
  };
  const handlePastSubmitFeedback = () => {
    logEvent(
      "answer_feedback_submitted",
      { interactionId: pastFeedback?.id, feedbackText: pastFeedback?.feedback, context: "past" },
      documentId,
    );
    setPastFeedback((prev) => (prev ? { ...prev, state: "submitted" } : null));
  };
  const handlePastDismissFeedback = () => setPastFeedback(null);

  const handleToggleSave = async (entry: TranscriptEntry) => {
    const id = entry.isCurrent
      ? respond.currentInteractionId
      : entry.interactionId;
    if (!id) return;
    const current = savedMap.get(id) ?? false;
    const next = !current;
    setSavedMap((prev) => new Map(prev).set(id, next));
    logEvent(
      "answer_saved_to_note",
      { annotationId, interactionId: id, saved: next, isPast: !entry.isCurrent },
      documentId,
    );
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

  // pageMap: page count per entry driven by text-only height (footer excluded).
  // fullHeights: total content height (text + footer) used to size the last slot.
  const [pageMap, setPageMap] = useState<Map<string, number>>(new Map());
  const [fullHeights, setFullHeights] = useState<Map<string, number>>(
    new Map(),
  );

  // textRefs: wrapper around badge + text only — drives page count.
  // contentRefs: outer div including invisible footer — drives adaptive last-slot height.
  const textRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const contentRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Flat list of snap slots
  const pages: Page[] = entries.flatMap((entry) => {
    const n = pageMap.get(entry.prompt) ?? 1;
    return Array.from({ length: n }, (_, p) => ({
      entry,
      pageNum: p,
      totalPages: n,
    }));
  });
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  const [focusedPageIdx, setFocusedPageIdx] = useState<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevSubmittedPromptRef = useRef<string | null>(null);

  // Re-measure whenever the set of entries changes.
  // ResizeObserver avoids the render→setState infinite loop that would occur if
  // scrollbar appearance changed content width on every render.
  const entryKey = entries.map((e) => e.prompt).join("\x00");
  useEffect(() => {
    const measure = () => {
      const pageUpdates = new Map<string, number>();
      const heightUpdates = new Map<string, number>();

      textRefs.current.forEach((el, prompt) => {
        const h = el.scrollHeight;
        pageUpdates.set(
          prompt,
          h > SNAP_HEIGHT ? Math.ceil(h / SNAP_HEIGHT) : 1,
        );
      });
      contentRefs.current.forEach((el, prompt) => {
        heightUpdates.set(prompt, el.scrollHeight);
      });

      setPageMap((prev) => {
        let same = pageUpdates.size === prev.size;
        if (same)
          pageUpdates.forEach((v, k) => {
            if (prev.get(k) !== v) same = false;
          });
        return same ? prev : new Map(pageUpdates);
      });
      setFullHeights((prev) => {
        let same = heightUpdates.size === prev.size;
        if (same)
          heightUpdates.forEach((v, k) => {
            if (prev.get(k) !== v) same = false;
          });
        return same ? prev : new Map(heightUpdates);
      });
    };

    const ro = new ResizeObserver(measure);
    textRefs.current.forEach((el) => ro.observe(el));
    contentRefs.current.forEach((el) => ro.observe(el));
    measure();
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryKey]);

  useEffect(() => {
    if (respond.submittedPrompt !== prevSubmittedPromptRef.current) {
      prevSubmittedPromptRef.current = respond.submittedPrompt;
      setFocusedPageIdx(null);
    }
  }, [respond.submittedPrompt]);

  // Flat page index of the last entry's first slot — the default target
  // whenever nothing is explicitly focused (fresh mount/reopen, or right
  // after a new prompt is submitted).
  const lastEntryFirstPageIdx = (() => {
    const lastEntry = entries[entries.length - 1];
    if (!lastEntry) return Math.max(0, pages.length - 1);
    const idx = pages.findIndex(
      (pg) => pg.entry === lastEntry && pg.pageNum === 0,
    );
    return idx === -1 ? Math.max(0, pages.length - 1) : idx;
  })();

  // While no page is explicitly focused, keep the view on the first slot of
  // the last entry. Re-runs whenever pageMap changes so it can't get stuck
  // on a flat page index computed before slot counts were fully measured.
  useEffect(() => {
    if (focusedPageIdx !== null) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    requestAnimationFrame(() => {
      container.scrollTo({
        top: lastEntryFirstPageIdx * SNAP_HEIGHT,
        behavior: "smooth",
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedPageIdx, entryKey, pageMap]);

  const currentPageIdx = Math.min(
    focusedPageIdx ?? lastEntryFirstPageIdx,
    Math.max(0, pages.length - 1),
  );
  const focusedEntry = pages[currentPageIdx]?.entry ?? null;

  // Container height: SNAP_HEIGHT for non-last pages; expands to fit text
  // remainder + footer when the last slot of an entry is focused.
  const currentPageData = pages[currentPageIdx] ?? null;
  const isOnLastSlot =
    currentPageData != null &&
    currentPageData.pageNum === currentPageData.totalPages - 1;
  const focusedFullH = currentPageData
    ? (fullHeights.get(currentPageData.entry.prompt) ?? SNAP_HEIGHT)
    : SNAP_HEIGHT;
  const containerH = isOnLastSlot
    ? Math.max(
        SNAP_HEIGHT,
        focusedFullH - currentPageData!.pageNum * SNAP_HEIGHT,
      )
    : SNAP_HEIGHT;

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
        logEvent(
          "past_interaction_viewed",
          { annotationId, interactionIndex: entryIdx },
          documentId,
        );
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
    const handleScrollEnd = () => {
      const idx = Math.round(container.scrollTop / SNAP_HEIGHT);
      if (idx >= 0 && idx < pagesRef.current.length) setFocusedPageIdx(idx);
    };
    container.addEventListener("scrollend", handleScrollEnd, { passive: true });
    return () => container.removeEventListener("scrollend", handleScrollEnd);
  }, [hasPages]);

  useEffect(() => {
    if (customQ.isOpen) inputRef.current?.focus();
  }, [customQ.isOpen, inputRef]);

  const wasDefaultPrompt = (entry: TranscriptEntry) =>
    (promptsByCategory[entry.category] ?? []).some(
      (p) => p.label === entry.prompt,
    );

  // Default prompts the user already asked under a category that's since been
  // deselected stay visible and clickable by folding into this row alongside
  // the current category's — rather than disappearing or freezing into static
  // transcript text.
  const staleDefaultPrompts: { id?: string; label: string }[] = entries
    .filter(
      (e) =>
        wasDefaultPrompt(e) &&
        !suggestedPrompts.some((p) => p.label === e.prompt),
    )
    .map((e) => ({ label: e.prompt }))
    .filter((p, i, arr) => arr.findIndex((q) => q.label === p.label) === i);

  const allDefaultPrompts = [...suggestedPrompts, ...staleDefaultPrompts];

  return (
    <>
      {allDefaultPrompts.length > 0 && (
        <div data-tour="suggested-prompts" className="flex w-full flex-row flex-wrap gap-1.5">
          {allDefaultPrompts.map((p) => (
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
        <div
          ref={scrollContainerRef}
          className="overflow-y-auto snap-y snap-mandatory"
          style={{ height: containerH }}
        >
          {pages.map(({ entry, pageNum, totalPages }) => {
            const entryId = entry.isCurrent
              ? respond.currentInteractionId
              : entry.interactionId;
            const isSaved = entryId ? (savedMap.get(entryId) ?? false) : false;
            const isPastFocused =
              !entry.isCurrent && pastFeedback?.id === entry.interactionId;
            const showThumbs = entry.isCurrent
              ? respond.feedbackUIState === "rating" ||
                (respond.feedbackUIState === "hidden" &&
                  respond.currentRating !== null)
              : !isPastFocused || pastFeedback?.state === "rating";
            const entryRating: "positive" | "negative" | null = entry.isCurrent
              ? respond.currentRating
              : (ratingMap.get(entry.interactionId ?? "") ?? null);
            const showInput = entry.isCurrent
              ? respond.feedbackUIState === "input"
              : isPastFocused && pastFeedback?.state === "input";
            const showSubmitted = entry.isCurrent
              ? respond.feedbackUIState === "submitted"
              : isPastFocused && pastFeedback?.state === "submitted";
            const showThankYou = entry.isCurrent
              ? respond.feedbackUIState === "thank-you"
              : isPastFocused && pastFeedback?.state === "thank-you";
            const onRegenerate = entry.isCurrent
              ? respond.regenerate
              : () =>
                  respond.regeneratePast({
                    interactionId: entry.interactionId!,
                    prompt: entry.prompt,
                    category: entry.category,
                    previousAnswer: entry.text,
                  });
            const onRatePositive = entry.isCurrent
              ? respond.ratePositive
              : () => handlePastRatePositive(entry.interactionId!);
            const onRateNegative = entry.isCurrent
              ? respond.rateNegative
              : () => handlePastRateNegative(entry.interactionId!);
            const onSubmitFeedback = entry.isCurrent
              ? respond.submitFeedback
              : handlePastSubmitFeedback;
            const onDismiss = entry.isCurrent
              ? respond.dismissFeedbackField
              : handlePastDismissFeedback;
            const feedbackText = entry.isCurrent
              ? respond.regenerateFeedback
              : (pastFeedback?.feedback ?? "");
            const onFeedbackChange = entry.isCurrent
              ? (v: string) => respond.setRegenerateFeedback(v)
              : (v: string) =>
                  setPastFeedback((prev) =>
                    prev ? { ...prev, feedback: v } : null,
                  );
            const isLastPage = pageNum === totalPages - 1;
            const fullH = fullHeights.get(entry.prompt) ?? SNAP_HEIGHT;
            const slotH = isLastPage
              ? Math.max(SNAP_HEIGHT, fullH - (totalPages - 1) * SNAP_HEIGHT)
              : SNAP_HEIGHT;

            return (
              <div
                key={`${entry.prompt}-p${pageNum}`}
                className="snap-start snap-always overflow-hidden relative"
                style={{ height: slotH }}
              >
                {/* Full content div — measured by contentRef (includes invisible footer). */}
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
                  style={{
                    transform:
                      pageNum > 0
                        ? `translateY(-${pageNum * SNAP_HEIGHT}px)`
                        : undefined,
                  }}
                >
                  {/* Text wrapper — measured by textRef (badge + text, no footer). */}
                  <div
                    ref={
                      pageNum === 0
                        ? (el) => {
                            if (el) textRefs.current.set(entry.prompt, el);
                            else textRefs.current.delete(entry.prompt);
                          }
                        : undefined
                    }
                    className="flex flex-col gap-2"
                  >
                    {!wasDefaultPrompt(entry) && (
                      <Badge
                        variant="secondary"
                        className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default w-fit flex items-center gap-1.5 bg-gray-300 text-gray-800"
                      >
                        <Quote size={11} className="shrink-0 opacity-60" />
                        <InlineMarkdown text={entry.prompt} />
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
                  </div>

                  {/* Footer — invisible on non-last pages so its layout height is
                      always counted by the ResizeObserver, preventing oscillation. */}
                  {!entry.loading && !entry.error && entry.text && (
                    <div className={isLastPage ? undefined : "invisible"}>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2 w-full">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <button
                                  data-tour={
                                    entry.isCurrent && regenerateTourReady
                                      ? "save-note-button"
                                      : undefined
                                  }
                                  onClick={() => handleToggleSave(entry)}
                                  disabled={!entryId}
                                  className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-30"
                                />
                              }
                            >
                              <Bookmark
                                size={15}
                                fill={isSaved ? "currentColor" : "none"}
                              />
                            </TooltipTrigger>
                            <TooltipContent>
                              {isSaved
                                ? "Rimuovi dalla nota"
                                : "Salva nella nota"}
                            </TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <button
                                  data-tour={
                                    entry.isCurrent && regenerateTourReady
                                      ? "regenerate-button"
                                      : undefined
                                  }
                                  onClick={onRegenerate}
                                  disabled={
                                    !entry.isCurrent &&
                                    (respond.regeneratingPastId !== null ||
                                      respond.loading)
                                  }
                                  className="text-gray-400 hover:text-gray-500 transition-colors disabled:opacity-30"
                                />
                              }
                            >
                              <RefreshCw size={15} />
                            </TooltipTrigger>
                            <TooltipContent>Rigenera risposta</TooltipContent>
                          </Tooltip>

                          {showThumbs && (
                            <>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      onClick={onRatePositive}
                                      className={
                                        entryRating === "positive"
                                          ? "text-gray-600 transition-colors"
                                          : entryRating === "negative"
                                            ? "text-gray-300 hover:text-gray-600 transition-colors"
                                            : "text-gray-400 hover:text-gray-600 transition-colors"
                                      }
                                    />
                                  }
                                >
                                  <ThumbsUp
                                    size={15}
                                    fill={
                                      entryRating === "positive"
                                        ? "currentColor"
                                        : "none"
                                    }
                                  />
                                </TooltipTrigger>
                                <TooltipContent>Utile</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      onClick={onRateNegative}
                                      className={
                                        entryRating === "negative"
                                          ? "text-gray-600 transition-colors"
                                          : entryRating === "positive"
                                            ? "text-gray-300 hover:text-gray-600 transition-colors"
                                            : "text-gray-400 hover:text-gray-600 transition-colors"
                                      }
                                    />
                                  }
                                >
                                  <ThumbsDown
                                    size={15}
                                    fill={
                                      entryRating === "negative"
                                        ? "currentColor"
                                        : "none"
                                    }
                                  />
                                </TooltipTrigger>
                                <TooltipContent>Non utile</TooltipContent>
                              </Tooltip>
                            </>
                          )}

                          {showInput && (
                            <>
                              <input
                                autoFocus
                                value={feedbackText}
                                onChange={(e) =>
                                  onFeedbackChange(e.target.value)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") onSubmitFeedback();
                                  if (e.key === "Escape") onDismiss();
                                }}
                                placeholder="Cosa miglioreresti? (opzionale)"
                                className="flex-1 min-w-0 rounded border border-gray-200 bg-white px-2 py-0.5 font-sans text-xs text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300"
                              />
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      onClick={onSubmitFeedback}
                                      className="shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
                                    />
                                  }
                                >
                                  <Send size={15} />
                                </TooltipTrigger>
                                <TooltipContent>Invia feedback</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      onClick={onDismiss}
                                      className="shrink-0 text-gray-300 hover:text-gray-500 transition-colors"
                                    />
                                  }
                                >
                                  <X size={15} />
                                </TooltipTrigger>
                                <TooltipContent>Chiudi</TooltipContent>
                              </Tooltip>
                            </>
                          )}

                          {showSubmitted && (
                            <>
                              <span className="flex-1 min-w-0 truncate font-sans text-xs text-gray-400 italic">
                                Feedback salvato — verrà usato per le prossime
                                rigenerazioni.
                              </span>
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <button
                                      onClick={onDismiss}
                                      className="shrink-0 text-gray-300 hover:text-gray-500 transition-colors"
                                    />
                                  }
                                >
                                  <X size={15} />
                                </TooltipTrigger>
                                <TooltipContent>Chiudi</TooltipContent>
                              </Tooltip>
                            </>
                          )}

                          {showThankYou && (
                            <span className="font-sans text-xs text-gray-400 italic">
                              Grazie per il feedback!
                            </span>
                          )}

                          <div className="ml-auto flex items-center pr-1">
                            <AiBadge />
                          </div>
                        </div>
                        {showInput && (
                          <p className="ml-[46px] font-sans text-[10px] text-gray-400 select-none">
                            Invio per inviare · Esc per chiudere
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {followupsLoading ? (
        <div className="flex flex-col gap-1">
          <p className="font-sans text-xs text-gray-400">Per approfondire...</p>
          <div className="flex w-full flex-row flex-wrap gap-1.5">
            <Skeleton width={130} height={24} borderRadius={9999} inline />
            <Skeleton width={100} height={24} borderRadius={9999} inline />
            <Skeleton width={150} height={24} borderRadius={9999} inline />
          </div>
        </div>
      ) : (
        cappedFollowups.length > 0 && (
          <div data-tour="followup-prompts" className="flex flex-col gap-1">
            <p className="font-sans text-xs text-gray-400">
              Per approfondire...
            </p>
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
        data-tour="free-question-badge"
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
