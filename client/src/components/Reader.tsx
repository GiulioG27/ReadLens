import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMinimalExplanation } from "../hooks/useMinimalExplanation";
import type { ReactNode } from "react";
import { useTextSelection } from "../hooks/useTextSelection";
import type { TextSelection } from "../hooks/useTextSelection";
import { useAnnotations } from "../hooks/useAnnotations";
import SelectionPopover from "./SelectionPopover";
import InlinePanel from "./LevelTwoPanel/InlinePanel";
import AnnotationNote from "./AnnotationNote";
import { Button } from "@/components/ui/button";
import type { AnnotationData, Language, TextDocument } from "../types";
import type { Mode } from "./LevelTwoPanel/shared";
import type { PastInteraction } from "../hooks/useRespond";
export type { Language, TextDocument };

const PARA_CLASS =
  "font-serif text-[1.125rem] leading-[1.8] text-gray-800 text-justify";

const PARA_SEPARATOR = "\n\n";

function buildParaData(content: string): { content: string; start: number }[] {
  const rawParagraphs = content.split(PARA_SEPARATOR);
  const data: { content: string; start: number }[] = [];
  let cursor = 0;
  for (const para of rawParagraphs) {
    if (para) data.push({ content: para, start: cursor });
    cursor += para.length + PARA_SEPARATOR.length;
  }
  return data;
}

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

function renderAnnotatedText(
  content: string,
  contentAbsoluteStart: number,
  annotations: AnnotationData[],
  onClick: (ann: AnnotationData, rect: DOMRect) => void,
  excludeId?: string,
): ReactNode {
  const contentEnd = contentAbsoluteStart + content.length;
  const relevant = annotations
    .filter(
      (a) =>
        a.id !== excludeId &&
        a.startOffset < contentEnd &&
        a.endOffset > contentAbsoluteStart,
    )
    .sort((a, b) => a.startOffset - b.startOffset);
  if (relevant.length === 0) return content;
  const nodes: ReactNode[] = [];
  let pos = 0;
  for (const ann of relevant) {
    const localStart = Math.max(0, ann.startOffset - contentAbsoluteStart);
    const localEnd = Math.min(
      content.length,
      ann.endOffset - contentAbsoluteStart,
    );
    if (localStart > pos) nodes.push(content.slice(pos, localStart));
    nodes.push(
      <span
        key={ann.id}
        className="underline decoration-1 decoration-gray-400 cursor-pointer hover:decoration-gray-700"
        onClick={(e) => onClick(ann, e.currentTarget.getBoundingClientRect())}
      >
        {content.slice(localStart, localEnd)}
      </span>,
    );
    pos = localEnd;
  }
  if (pos < content.length) nodes.push(content.slice(pos));
  return nodes;
}

function SplitParagraph({
  para,
  paraIndex,
  expandedState,
  language,
  annotations,
  onAnnotationClick,
  onClose,
}: {
  para: { content: string; start: number };
  paraIndex: number;
  expandedState: {
    selection: TextSelection;
    splitOffset: number;
    annotationId?: string;
    initialMode?: Mode;
    initialPastInteractions?: PastInteraction[];
  };
  language: Language;
  annotations: AnnotationData[];
  onAnnotationClick: (ann: AnnotationData, rect: DOMRect) => void;
  onClose: () => void;
}) {
  const localOffset = expandedState.splitOffset - para.start;
  const before = para.content.slice(0, localOffset);
  const after = para.content.slice(localOffset);

  const selStart = Math.max(
    0,
    expandedState.selection.absoluteStart - para.start,
  );
  const selEnd = Math.min(
    before.length,
    expandedState.selection.absoluteEnd - para.start,
  );

  return (
    <div>
      <p
        data-para-index={paraIndex}
        className={`${PARA_CLASS}${after ? " [text-align-last:justify]" : ""}`}
      >
        {renderAnnotatedText(
          before.slice(0, selStart),
          para.start,
          annotations,
          onAnnotationClick,
        )}
        <span
          className="py-[0.4em] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
          style={{ backgroundColor: "var(--selection-bg)" }}
        >
          {before.slice(selStart, selEnd)}
        </span>
        {renderAnnotatedText(
          before.slice(selEnd),
          para.start + selEnd,
          annotations,
          onAnnotationClick,
        )}
      </p>
      <div className="mt-2">
        <InlinePanel
          selection={expandedState.selection}
          language={language}
          annotationId={expandedState.annotationId}
          onClose={onClose}
          initialMode={expandedState.initialMode}
          initialPastInteractions={expandedState.initialPastInteractions}
        />
      </div>
      {after && (
        <p className={`mt-5 ${PARA_CLASS}`}>
          {renderAnnotatedText(
            after,
            expandedState.splitOffset,
            annotations,
            onAnnotationClick,
          )}
        </p>
      )}
    </div>
  );
}

function SplitParagraphWithAnnotation({
  para,
  paraIndex,
  annotation,
  splitOffset,
  language,
  annotations,
  onAnnotationClick,
  onClose,
  onDeleteAnnotation,
  onDeleteInteraction,
  onExploreMore,
}: {
  para: { content: string; start: number };
  paraIndex: number;
  annotation: AnnotationData;
  splitOffset: number;
  language: Language;
  annotations: AnnotationData[];
  onAnnotationClick: (ann: AnnotationData, rect: DOMRect) => void;
  onClose: () => void;
  onDeleteAnnotation?: () => void;
  onDeleteInteraction?: (interactionId: string) => void;
  onExploreMore?: () => void;
}) {
  const localSplit = splitOffset - para.start;
  const localAnnStart = annotation.startOffset - para.start;
  const localAnnEnd = Math.min(localSplit, annotation.endOffset - para.start);
  const before = para.content.slice(0, localSplit);
  const after = para.content.slice(localSplit);

  return (
    <div>
      <p
        data-para-index={paraIndex}
        className={`${PARA_CLASS}${after ? " [text-align-last:justify]" : ""}`}
      >
        {renderAnnotatedText(
          before.slice(0, localAnnStart),
          para.start,
          annotations,
          onAnnotationClick,
          annotation.id,
        )}
        {localAnnEnd > localAnnStart && (
          <span className="underline decoration-2 decoration-gray-700">
            {before.slice(localAnnStart, localAnnEnd)}
          </span>
        )}
        {renderAnnotatedText(
          before.slice(localAnnEnd),
          para.start + localAnnEnd,
          annotations,
          onAnnotationClick,
          annotation.id,
        )}
      </p>
      <div className="mt-2">
        <AnnotationNote
          annotation={annotation}
          language={language}
          onClose={onClose}
          onDeleteAnnotation={onDeleteAnnotation}
          onDeleteInteraction={onDeleteInteraction}
          onExploreMore={onExploreMore}
        />
      </div>
      {after && (
        <p className={`mt-5 ${PARA_CLASS}`}>
          {renderAnnotatedText(
            after,
            splitOffset,
            annotations,
            onAnnotationClick,
            annotation.id,
          )}
        </p>
      )}
    </div>
  );
}

// TODO: the state management logic (expandedState, activeAnnotation, minimalSelection and
// their handlers) could be extracted into a useReaderState hook to reduce component size.
export default function Reader({
  doc,
  language = "en",
  onLanguageChange,
  userId,
  documentId,
  onBack,
}: {
  doc: TextDocument;
  language?: Language;
  onLanguageChange?: (language: Language) => void;
  userId?: string;
  documentId?: string;
  onBack?: () => void;
}) {
  const articleRef = useRef<HTMLElement>(null);
  const paraData = useMemo(() => buildParaData(doc.content), [doc.content]);
  const { selection, clearSelection } = useTextSelection(
    articleRef,
    paraData,
    doc.content,
  );
  const {
    annotations,
    addAnnotation,
    refetch,
    removeAnnotation,
    removeInteraction,
  } = useAnnotations(userId ?? "", documentId);
  const pendingAnnotationRef = useRef<AnnotationData | null>(null);
  const [minimalSelection, setMinimalSelection] = useState<typeof selection>(null);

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
  } = useMinimalExplanation(minimalSelection, userId ?? "", documentId);

  // When the /api/minimal response arrives, store the annotation and patch the panel's
  // annotationId if it was opened before the response came back.
  useEffect(() => {
    if (!minimalResponses || !minimalSelection) return;
    const ann: AnnotationData = {
      id: minimalResponses.annotationId,
      selection: minimalSelection.selectedText,
      startOffset: minimalSelection.absoluteStart,
      endOffset: minimalSelection.absoluteEnd,
      minimalResponse: { it: minimalResponses.it, en: minimalResponses.en },
    };
    pendingAnnotationRef.current = ann;
    setExpandedState((prev) => {
      if (prev && !prev.annotationId) return { ...prev, annotationId: ann.id };
      return prev;
    });
  }, [minimalResponses, minimalSelection]);

  const [expandedState, setExpandedState] = useState<{
    selection: TextSelection;
    splitOffset: number;
    annotationId?: string;
    initialMode?: Mode;
    initialPastInteractions?: PastInteraction[];
  } | null>(null);
  const [activeAnnotation, setActiveAnnotation] = useState<{
    annotation: AnnotationData;
    paraIndex: number;
    splitOffset: number;
  } | null>(null);

  const commitPending = useCallback(() => {
    if (pendingAnnotationRef.current) {
      addAnnotation(pendingAnnotationRef.current);
      pendingAnnotationRef.current = null;
    }
  }, [addAnnotation]);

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
    const contextEnd = Math.min(doc.content.length, annotation.endOffset + 60);
    const selection: TextSelection = {
      selectedText: annotation.selection,
      context: doc.content.slice(contextStart, contextEnd),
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
          conversationId: null,
          text: i.response,
          followUpPrompts: { it: i.followUpPromptsIt, en: i.followUpPromptsEn },
        },
        error: false,
        category: i.category,
      }));
    setActiveAnnotation(null);
    setExpandedState({
      selection,
      splitOffset,
      annotationId: annotation.id,
      initialMode: "practice",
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
    setActiveAnnotation({ annotation, paraIndex, splitOffset });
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

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <SelectionPopover
        selection={effectiveSelection}
        language={language}
        onClose={handlePopoverClose}
        onExpand={handleExpand}
        loading={minimalLoading}
        responses={minimalResponses}
        error={minimalError}
      />
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between gap-4">
        {onBack ? (
          <button
            onClick={onBack}
            className="text-sm text-gray-400 font-sans hover:text-gray-700 transition-colors shrink-0"
          >
            {language === "it" ? "← Libreria" : "← Library"}
          </button>
        ) : (
          <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
            {doc.title}
          </span>
        )}
        <Button
          variant="outline"
          size="sm"
          data-language-switch
          onClick={() => onLanguageChange?.(language === "it" ? "en" : "it")}
          className="text-xs font-sans select-none"
        >
          <span
            className={
              language === "it" ? "font-bold text-gray-900" : "text-gray-400"
            }
          >
            IT
          </span>
          <span className="text-gray-400"> / </span>
          <span
            className={
              language === "en" ? "font-bold text-gray-900" : "text-gray-400"
            }
          >
            EN
          </span>
        </Button>
      </header>

      <main className="pt-16 pb-20 px-6 flex justify-center">
        <article ref={articleRef} className="w-full max-w-[65ch]">
          <div className="mt-10 mb-8">
            <h1 className="font-serif text-2xl font-bold text-gray-900 mb-1">
              {doc.title}
            </h1>
            <p className="font-sans text-sm text-gray-500">{doc.author}</p>
          </div>

          <div className="space-y-5">
            {paraData.map((para, i) =>
              i === expandedParaIndex && expandedState ? (
                <SplitParagraph
                  key={i}
                  para={para}
                  paraIndex={i}
                  expandedState={expandedState}
                  language={language}
                  annotations={annotations}
                  onAnnotationClick={handleAnnotationClick}
                  onClose={handlePanelClose}
                />
              ) : i === activeAnnotation?.paraIndex && activeAnnotation ? (
                <SplitParagraphWithAnnotation
                  key={i}
                  para={para}
                  paraIndex={i}
                  annotation={
                    annotations.find(
                      (a) => a.id === activeAnnotation.annotation.id,
                    ) ?? activeAnnotation.annotation
                  }
                  splitOffset={activeAnnotation.splitOffset}
                  language={language}
                  annotations={annotations}
                  onAnnotationClick={handleAnnotationClick}
                  onClose={() => setActiveAnnotation(null)}
                  onDeleteAnnotation={() => {
                    removeAnnotation(activeAnnotation.annotation.id).catch(
                      console.error,
                    );
                    setActiveAnnotation(null);
                  }}
                  onDeleteInteraction={(interactionId) =>
                    removeInteraction(
                      activeAnnotation.annotation.id,
                      interactionId,
                    ).catch(console.error)
                  }
                  onExploreMore={handleExploreMore}
                />
              ) : (
                <p key={i} data-para-index={i} className={PARA_CLASS}>
                  {renderAnnotatedText(
                    para.content,
                    para.start,
                    annotations,
                    handleAnnotationClick,
                  )}
                </p>
              ),
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
