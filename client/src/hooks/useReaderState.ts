import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { useMinimalExplanation } from "./useMinimalExplanation";
import type { TextSelection } from "./useTextSelection";
import type { AnnotationData } from "../types";
import type { PastInteraction } from "./useRespond";
import type { StoredClassification } from "./useClassification";
import type { LogEvent } from "./useAnalytics";
import { apiPost } from "../lib/api";

export type ExpandedState = {
  selection: TextSelection;
  splitOffset: number;
  annotationId?: string;
  initialPastInteractions?: PastInteraction[];
  initialClassification?: StoredClassification | null;
};

export type ActiveAnnotation = {
  annotations: AnnotationData[]; // sorted ascending by startOffset
  cardTop: number;
  selectionLineHeight: number;
};

// Maps a character offset within paraEl's text content to the (Text node, offset) pair
// that contains it, walking the rendered DOM rather than the raw paragraph string — this
// stays correct regardless of how many annotation <span> wrappers split up the text node.
function resolveTextPosition(
  paraEl: Element,
  charIndex: number,
): { node: Text; offset: number } | null {
  const walker = document.createTreeWalker(paraEl, NodeFilter.SHOW_TEXT);
  let consumed = 0;
  let lastNode: Text | null = null;
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node as Text;
    const len = text.data.length;
    if (consumed + len >= charIndex) {
      return { node: text, offset: charIndex - consumed };
    }
    consumed += len;
    lastNode = text;
  }
  return lastNode ? { node: lastNode, offset: lastNode.data.length } : null;
}

// Top of the last visual line spanned by paraEl's text in [0, endOffset). Using a range
// from the very start (rather than measuring a single character) avoids the ambiguous,
// often-empty client rect browsers give a lone whitespace character sitting at a soft
// line-wrap boundary.
function lastLineTop(paraEl: Element, endOffset: number): number | null {
  if (endOffset <= 0) return null;
  const start = resolveTextPosition(paraEl, 0);
  const end = resolveTextPosition(paraEl, endOffset);
  if (!start || !end) return null;
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  const rects = range.getClientRects();
  return rects.length ? rects[rects.length - 1].top : null;
}

// Snaps a split point to the natural end of the line it falls on, purely via DOM text
// measurement — no screen-coordinate hit-testing (document.elementsFromPoint /
// caretRangeFromPoint) is involved. That hit-test approach used to intercept a probe point
// against whatever was rendered on top of the page, which made it fragile against any
// overlapping UI (react-joyride's tour overlay/spotlight in particular — its portal DOM can
// linger asymmetrically around tour start/end, intermittently breaking the probe). Measuring
// the paragraph's own text rects sidesteps that class of bug entirely.
function computeSplitOffset(
  absoluteEnd: number,
  articleEl: HTMLElement,
  paraData: { content: string; start: number }[],
): number {
  const paraIndex = paraData.findIndex(
    (p) => absoluteEnd >= p.start && absoluteEnd <= p.start + p.content.length,
  );
  if (paraIndex === -1) return absoluteEnd;
  const para = paraData[paraIndex];
  const paraEl = articleEl.querySelector(`[data-para-index="${paraIndex}"]`);
  if (!paraEl) return absoluteEnd;
  const localOffset = absoluteEnd - para.start;
  const totalLength = para.content.length;
  if (localOffset <= 0 || localOffset >= totalLength) return absoluteEnd;

  const refTop = lastLineTop(paraEl, localOffset);
  if (refTop === null) return absoluteEnd;
  let end = localOffset;
  while (end < totalLength) {
    const nextTop = lastLineTop(paraEl, end + 1);
    if (nextTop === null || Math.abs(nextTop - refTop) > 2) break;
    end++;
  }
  return para.start + end;
}

export function useReaderState({
  selection,
  clearSelection,
  annotations,
  addAnnotation,
  refetch,
  articleRef,
  paraData,
  docContent,
  documentId,
  logEvent,
}: {
  selection: TextSelection | null;
  clearSelection: () => void;
  annotations: AnnotationData[];
  addAnnotation: (ann: AnnotationData) => void;
  refetch: () => void;
  articleRef: RefObject<HTMLElement>;
  paraData: { content: string; start: number }[];
  docContent: string;
  documentId?: string;
  logEvent: LogEvent;
}) {
  const pendingAnnotationRef = useRef<AnnotationData | null>(null);
  const [minimalSelection, setMinimalSelection] =
    useState<TextSelection | null>(null);

  const effectiveSelection = selection;

  // A selection whose bounds exactly match an existing annotation replays that annotation
  // instead of creating a new (possibly overlapping) one.
  const exactAnnotation = useMemo(() => {
    if (!selection) return null;
    return (
      annotations.find(
        (a) =>
          a.startOffset === selection.absoluteStart &&
          a.endOffset === selection.absoluteEnd,
      ) ?? null
    );
  }, [selection, annotations]);

  // Keep minimalSelection alive through expand (clearSelection sets selection to null but we
  // don't reset minimalSelection there, so the in-flight /api/minimal request can still complete).
  // Skipped for an exact rematch: we reuse the stored annotation instead of fetching/creating.
  useEffect(() => {
    if (effectiveSelection && !exactAnnotation) setMinimalSelection(effectiveSelection);
  }, [effectiveSelection, exactAnnotation]);

  // Drag-selections only: a brand-new selection (isNew: true) or re-selecting the exact bounds
  // of an already-annotated passage (isNew: false). Clicking an underlined word to open its
  // note is a distinct "note_opened" event, logged in handleAnnotationClick below.
  useEffect(() => {
    if (!effectiveSelection) return;
    logEvent(
      "selection",
      {
        selectedText: effectiveSelection.selectedText,
        startOffset: effectiveSelection.absoluteStart,
        endOffset: effectiveSelection.absoluteEnd,
        isNew: !exactAnnotation,
      },
      documentId,
    );
  }, [effectiveSelection, exactAnnotation, documentId, logEvent]);

  const {
    responses: minimalResponsesFromApi,
    loading: minimalLoadingFromApi,
    error: minimalErrorFromApi,
    errorMessage: minimalErrorMessageFromApi,
  } = useMinimalExplanation(minimalSelection);

  const minimalResponses = exactAnnotation
    ? exactAnnotation.minimalResponse
    : minimalResponsesFromApi;
  const minimalLoading = exactAnnotation ? false : minimalLoadingFromApi;
  const minimalError = exactAnnotation ? false : minimalErrorFromApi;
  const minimalErrorMessage = exactAnnotation ? "" : minimalErrorMessageFromApi;

  const [expandedState, setExpandedState] = useState<ExpandedState | null>(
    null,
  );
  const [activeAnnotation, setActiveAnnotation] =
    useState<ActiveAnnotation | null>(null);

  const commitPending = useCallback(() => {
    if (pendingAnnotationRef.current) {
      addAnnotation(pendingAnnotationRef.current);
      pendingAnnotationRef.current = null;
    }
  }, [addAnnotation]);

  // When the /api/minimal response arrives and the selection is still active, persist the
  // annotation. The POST /api/annotations call is intentionally deferred to this point so that
  // dismissing the popover before the LLM responds never creates an annotation.
  useEffect(() => {
    if (!minimalResponses || !minimalSelection) return;
    let cancelled = false;
    const sel = minimalSelection;
    const resp = minimalResponses;
    apiPost<{ id: string }>("/api/annotations", {
      documentId,
      selection: sel.selectedText,
      startOffset: sel.absoluteStart,
      endOffset: sel.absoluteEnd,
      minimalResponse: { it: resp.it },
    }).then(({ id }) => {
      if (cancelled) return;
      const ann: AnnotationData = {
        id,
        selection: sel.selectedText,
        startOffset: sel.absoluteStart,
        endOffset: sel.absoluteEnd,
        minimalResponse: { it: resp.it },
      };
      pendingAnnotationRef.current = ann;
      setExpandedState((prev) => {
        if (prev && !prev.annotationId) return { ...prev, annotationId: id };
        return prev;
      });
      logEvent("annotation_created", { annotationId: id, selectedText: sel.selectedText }, documentId);
    });
    return () => { cancelled = true; };
  }, [minimalResponses, minimalSelection, documentId, logEvent]);

  useEffect(() => {
    if (selection) {
      commitPending();
      setExpandedState(null);
      setActiveAnnotation(null);
    }
  }, [selection, commitPending]);

  function buildPastInteractions(annotation: AnnotationData): PastInteraction[] {
    return (annotation.interactions ?? [])
      .map((i) => ({
        prompt: i.prompt,
        interactionId: i.id,
        savedToNote: i.savedToNote,
        result: {
          conversationId: undefined,
          interactionId: i.id,
          text: i.response,
          followUpPrompts: { it: i.followUpPromptsIt },
        },
        error: false,
        category: i.category,
      }));
  }

  // Builds the panel state that resumes an existing annotation right where it was left off —
  // shared by clicking "Approfondisci" on a note and re-selecting the exact same passage.
  function buildExpandedStateForAnnotation(
    annotation: AnnotationData,
  ): ExpandedState | null {
    const articleEl = articleRef.current;
    if (!articleEl) return null;
    const spans = articleEl.querySelectorAll<HTMLElement>(
      `[data-annotation-id~="${annotation.id}"]`,
    );
    const lastSpan = spans.length > 0 ? spans[spans.length - 1] : null;
    const splitOffset = lastSpan
      ? computeSplitOffset(annotation.endOffset, articleEl, paraData)
      : annotation.endOffset;
    const contextStart = Math.max(0, annotation.startOffset - 60);
    const contextEnd = Math.min(docContent.length, annotation.endOffset + 60);
    const syntheticSelection: TextSelection = {
      selectedText: annotation.selection,
      context: docContent.slice(contextStart, contextEnd),
      absoluteStart: annotation.startOffset,
      absoluteEnd: annotation.endOffset,
      rect: new DOMRect(),
    };
    return {
      selection: syntheticSelection,
      splitOffset,
      annotationId: annotation.id,
      initialPastInteractions: buildPastInteractions(annotation),
      initialClassification:
        annotation.category && annotation.rankedCategories
          ? { category: annotation.category, rankedCategories: annotation.rankedCategories }
          : null,
    };
  }

  function handleExpand() {
    if (!effectiveSelection || !articleRef.current) return;
    if (exactAnnotation) {
      const built = buildExpandedStateForAnnotation(exactAnnotation);
      if (built) setExpandedState(built);
      clearSelection();
      return;
    }
    const splitOffset = computeSplitOffset(
      effectiveSelection.absoluteEnd,
      articleRef.current,
      paraData,
    );
    setExpandedState({
      selection: effectiveSelection,
      splitOffset,
      annotationId: pendingAnnotationRef.current?.id,
    });
    clearSelection();
  }

  function handlePopoverClose() {
    commitPending();
    clearSelection();
    setMinimalSelection(null);
  }

  function handlePanelClose() {
    commitPending();
    setExpandedState(null);
    setMinimalSelection(null);
    refetch();
  }

  function handleExploreMore(annotation: AnnotationData) {
    setActiveAnnotation(null);
    const liveAnnotation = annotations.find((a) => a.id === annotation.id) ?? annotation;
    const built = buildExpandedStateForAnnotation(liveAnnotation);
    if (built) setExpandedState(built);
    logEvent("explore_more_clicked", { annotationId: annotation.id }, documentId);
  }

  function handleAnnotationClick(annotations: AnnotationData[], rect: DOMRect) {
    clearSelection();
    setExpandedState(null);
    const sorted = [...annotations].sort((a, b) => a.startOffset - b.startOffset);
    logEvent("note_opened", { annotationIds: sorted.map((a) => a.id) }, documentId);
    // The note should always appear next to the first paragraph the topmost annotation
    // touches, regardless of which paragraph's highlighted span the user actually clicked on.
    const articleEl = articleRef.current;
    const firstSpan = articleEl?.querySelector<HTMLElement>(
      `[data-annotation-id~="${sorted[0].id}"]`,
    );
    const targetRect = firstSpan?.getBoundingClientRect() ?? rect;
    const articleRect = articleEl?.getBoundingClientRect();
    const cardTop = articleRect
      ? targetRect.top - articleRect.top
      : targetRect.top;
    const firstLineRect = firstSpan?.getClientRects()[0];
    const selectionLineHeight = firstLineRect?.height ?? targetRect.height;
    setActiveAnnotation({ annotations: sorted, cardTop, selectionLineHeight });
  }

  // Uses index explicitly because look-ahead to paraData[i+1] is needed
  const expandedParaIndex = expandedState
    ? paraData.findIndex(
        (_, i) =>
          expandedState.selection.absoluteEnd >= paraData[i].start &&
          (i === paraData.length - 1 ||
            expandedState.selection.absoluteEnd < paraData[i + 1].start),
      )
    : -1;

  return {
    effectiveSelection,
    minimalLoading,
    minimalResponses,
    minimalError,
    minimalErrorMessage,
    expandedState,
    activeAnnotation,
    expandedParaIndex,
    handleExpand,
    handlePopoverClose,
    handlePanelClose,
    handleExploreMore,
    handleAnnotationClick,
    setActiveAnnotation,
  };
}
