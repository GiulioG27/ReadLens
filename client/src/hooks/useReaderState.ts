import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { useMinimalExplanation } from "./useMinimalExplanation";
import type { TextSelection } from "./useTextSelection";
import type { AnnotationData } from "../types";
import type { Mode } from "../components/LevelTwoPanel/shared";
import type { PastInteraction } from "./useRespond";
import { apiPost } from "../lib/api";

export type ExpandedState = {
  selection: TextSelection;
  splitOffset: number;
  annotationId?: string;
  initialMode?: Mode;
  initialPastInteractions?: PastInteraction[];
};

export type ActiveAnnotation = {
  annotation: AnnotationData;
  paraIndex: number;
  splitOffset: number;
  side: "left" | "right";
  cardTop: number;
};

function computeSplitOffset(
  absoluteEnd: number,
  rect: DOMRect,
  articleEl: HTMLElement,
  paraData: { content: string; start: number }[],
): number {
  let splitOffset = absoluteEnd;
  const articleRect = articleEl.getBoundingClientRect();
  const caretRange = document.caretRangeFromPoint(
    articleRect.right - 2,
    rect.bottom - 2,
  );
  if (caretRange) {
    let node: Node | null = caretRange.startContainer;
    let paraEl: Element | null = null;
    while (node && node !== articleEl) {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        (node as Element).hasAttribute("data-para-index")
      ) {
        paraEl = node as Element;
        break;
      }
      node = node.parentNode;
    }
    if (paraEl) {
      const paraIndex = parseInt(paraEl.getAttribute("data-para-index")!, 10);
      const r = document.createRange();
      r.setStart(paraEl, 0);
      r.setEnd(caretRange.startContainer, caretRange.startOffset);
      const computed = paraData[paraIndex].start + r.toString().length;
      if (computed >= absoluteEnd) splitOffset = computed;
    }
  }
  return splitOffset;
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
  userId,
  documentId,
}: {
  selection: TextSelection | null;
  clearSelection: () => void;
  annotations: AnnotationData[];
  addAnnotation: (ann: AnnotationData) => void;
  refetch: () => void;
  articleRef: RefObject<HTMLElement>;
  paraData: { content: string; start: number }[];
  docContent: string;
  userId: string;
  documentId?: string;
}) {
  const pendingAnnotationRef = useRef<AnnotationData | null>(null);
  const [minimalSelection, setMinimalSelection] =
    useState<TextSelection | null>(null);

  const effectiveSelection = useMemo(() => {
    if (!selection) return null;
    const overlaps = annotations.some(
      (a) =>
        selection.absoluteStart < a.endOffset &&
        selection.absoluteEnd > a.startOffset,
    );
    return overlaps ? null : selection;
  }, [selection, annotations]);

  // Keep minimalSelection alive through expand (clearSelection sets selection to null but we
  // don't reset minimalSelection there, so the in-flight /api/minimal request can still complete).
  useEffect(() => {
    if (effectiveSelection) setMinimalSelection(effectiveSelection);
  }, [effectiveSelection]);

  const {
    responses: minimalResponses,
    loading: minimalLoading,
    error: minimalError,
  } = useMinimalExplanation(minimalSelection);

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
      userId,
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
    });
    return () => { cancelled = true; };
  }, [minimalResponses, minimalSelection, userId, documentId]);

  useEffect(() => {
    if (selection) {
      commitPending();
      setExpandedState(null);
      setActiveAnnotation(null);
    }
  }, [selection, commitPending]);

  function handleExpand() {
    if (!effectiveSelection || !articleRef.current) return;
    const splitOffset = computeSplitOffset(
      effectiveSelection.absoluteEnd,
      effectiveSelection.rect,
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

  function handleExploreMore() {
    if (!activeAnnotation) return;
    const { annotation, splitOffset } = activeAnnotation;
    const contextStart = Math.max(0, annotation.startOffset - 60);
    const contextEnd = Math.min(docContent.length, annotation.endOffset + 60);
    const syntheticSelection: TextSelection = {
      selectedText: annotation.selection,
      context: docContent.slice(contextStart, contextEnd),
      absoluteStart: annotation.startOffset,
      absoluteEnd: annotation.endOffset,
      rect: new DOMRect(),
    };
    const initialPastInteractions: PastInteraction[] = (
      annotation.interactions ?? []
    )
      .filter((i) => i.mode === "comprehension")
      .map((i) => ({
        prompt: i.prompt,
        result: {
          conversationId: undefined,
          interactionId: undefined,
          text: i.response,
          followUpPrompts: { it: i.followUpPromptsIt },
        },
        error: false,
        category: i.category,
      }));
    setActiveAnnotation(null);
    setExpandedState({
      selection: syntheticSelection,
      splitOffset,
      annotationId: annotation.id,
      initialMode: "comprehension",
      initialPastInteractions,
    });
  }

  function handleAnnotationClick(annotation: AnnotationData, rect: DOMRect) {
    clearSelection();
    setExpandedState(null);
    const paraIndex = paraData.findIndex(
      (_, i) =>
        annotation.endOffset > paraData[i].start &&
        (i === paraData.length - 1 ||
          annotation.endOffset <= paraData[i + 1].start),
    );
    const splitOffset = articleRef.current
      ? computeSplitOffset(
          annotation.endOffset,
          rect,
          articleRef.current,
          paraData,
        )
      : annotation.endOffset;
    const articleRect = articleRef.current?.getBoundingClientRect();
    const articleCenterX = articleRect
      ? articleRect.left + articleRect.width / 2
      : window.innerWidth / 2;
    const side: "left" | "right" = rect.right > articleCenterX ? "right" : "left";
    const cardTop = articleRect ? rect.top - articleRect.top : rect.top;
    setActiveAnnotation({ annotation, paraIndex, splitOffset, side, cardTop });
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
