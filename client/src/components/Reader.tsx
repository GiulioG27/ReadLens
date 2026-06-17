import { useMemo, useRef, useState, useEffect } from "react";
import type { ReactNode } from "react";
import { Settings } from "lucide-react";
import { useTextSelection } from "../hooks/useTextSelection";
import { useAnnotations } from "../hooks/useAnnotations";
import { useReaderState } from "../hooks/useReaderState";
import SelectionPopover from "./SelectionPopover";
import InlinePanel from "./LevelTwoPanel/InlinePanel";
import AnnotationNote from "./AnnotationNote";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AnnotationData, TextDocument } from "../types";
export type { TextDocument };

const ANNOTATION_COLORS = [
  { label: "Giallo", bg: "#fef9c3", active: "#fef08a" },
  { label: "Verde", bg: "#dcfce7", active: "#bbf7d0" },
  { label: "Azzurro", bg: "#e0f2fe", active: "#bae6fd" },
  { label: "Rosa", bg: "#fce7f3", active: "#fbcfe8" },
  { label: "Viola", bg: "#f3e8ff", active: "#e9d5ff" },
];

const PARA_CLASS =
  "font-serif text-[1.125rem] leading-[1.65] text-gray-800 text-justify";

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

function renderAnnotatedText(
  content: string,
  contentAbsoluteStart: number,
  annotations: AnnotationData[],
  onClick: (ann: AnnotationData, rect: DOMRect) => void,
  hoveredAnnotationId: string | null,
  onHoverChange: (id: string | null) => void,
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
        data-annotation-id={ann.id}
        className="cursor-pointer [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
        style={{
          backgroundColor:
            hoveredAnnotationId === ann.id
              ? "var(--ann-active)"
              : "var(--ann-bg)",
        }}
        onMouseEnter={() => onHoverChange(ann.id)}
        onMouseLeave={() => onHoverChange(null)}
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

// Renders a single paragraph that is (at least partially) covered by a highlighted range
// (an open annotation note, or a multi-paragraph selection being expanded), clamping the
// highlight to this paragraph's own bounds. This lets the "focused" style be applied
// independently to every paragraph a multi-paragraph range spans, instead of only the one
// paragraph the user happened to click from / the one the inline panel is inserted into.
function renderHighlightedParagraph(
  para: { content: string; start: number },
  rangeStart: number,
  rangeEnd: number,
  colorVar: string,
  extraSpanClassName: string,
  annotations: AnnotationData[],
  onAnnotationClick: (ann: AnnotationData, rect: DOMRect) => void,
  hoveredAnnotationId: string | null,
  onHoverChange: (id: string | null) => void,
  excludeAnnotationId?: string,
  spanAnnotationId?: string,
): ReactNode {
  const localStart = Math.max(0, rangeStart - para.start);
  const localEnd = Math.min(para.content.length, rangeEnd - para.start);
  return (
    <>
      {renderAnnotatedText(
        para.content.slice(0, localStart),
        para.start,
        annotations,
        onAnnotationClick,
        hoveredAnnotationId,
        onHoverChange,
        excludeAnnotationId,
      )}
      {localEnd > localStart && (
        <span
          data-annotation-id={spanAnnotationId}
          className={`[-webkit-box-decoration-break:clone] [box-decoration-break:clone]${extraSpanClassName ? ` ${extraSpanClassName}` : ""}`}
          style={{ backgroundColor: colorVar }}
        >
          {para.content.slice(localStart, localEnd)}
        </span>
      )}
      {renderAnnotatedText(
        para.content.slice(localEnd),
        para.start + localEnd,
        annotations,
        onAnnotationClick,
        hoveredAnnotationId,
        onHoverChange,
        excludeAnnotationId,
      )}
    </>
  );
}

function SplitParagraph({
  para,
  paraIndex,
  splitOffset,
  highlight,
  annotations,
  onAnnotationClick,
  hoveredAnnotationId,
  onAnnotationHover,
  panel,
}: {
  para: { content: string; start: number };
  paraIndex: number;
  splitOffset: number;
  highlight?: {
    absoluteStart: number;
    absoluteEnd: number;
    style: "selection" | "annotation";
  };
  annotations: AnnotationData[];
  onAnnotationClick: (ann: AnnotationData, rect: DOMRect) => void;
  hoveredAnnotationId: string | null;
  onAnnotationHover: (id: string | null) => void;
  panel: ReactNode;
}) {
  const localSplit = splitOffset - para.start;
  const before = para.content.slice(0, localSplit);
  const after = para.content.slice(localSplit);

  const localHighlightStart = highlight
    ? Math.max(0, highlight.absoluteStart - para.start)
    : null;
  const localHighlightEnd = highlight
    ? Math.min(before.length, highlight.absoluteEnd - para.start)
    : null;

  return (
    <div>
      <p
        data-para-index={paraIndex}
        className={`${PARA_CLASS}${after ? " [text-align-last:justify]" : ""}`}
      >
        {localHighlightStart !== null && localHighlightEnd !== null ? (
          <>
            {renderAnnotatedText(
              before.slice(0, localHighlightStart),
              para.start,
              annotations,
              onAnnotationClick,
              hoveredAnnotationId,
              onAnnotationHover,
            )}
            {localHighlightEnd > localHighlightStart &&
              (highlight!.style === "selection" ? (
                <span
                  className="py-[0.4em] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
                  style={{ backgroundColor: "var(--selection-bg)" }}
                >
                  {before.slice(localHighlightStart, localHighlightEnd)}
                </span>
              ) : (
                <span
                  className="[-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
                  style={{ backgroundColor: "var(--ann-active)" }}
                >
                  {before.slice(localHighlightStart, localHighlightEnd)}
                </span>
              ))}
            {renderAnnotatedText(
              before.slice(localHighlightEnd),
              para.start + localHighlightEnd,
              annotations,
              onAnnotationClick,
              hoveredAnnotationId,
              onAnnotationHover,
            )}
          </>
        ) : (
          renderAnnotatedText(
            before,
            para.start,
            annotations,
            onAnnotationClick,
            hoveredAnnotationId,
            onAnnotationHover,
          )
        )}
      </p>
      <div className="mt-2">{panel}</div>
      {after && (
        <p className={`mt-5 ${PARA_CLASS}`}>
          {renderAnnotatedText(
            after,
            splitOffset,
            annotations,
            onAnnotationClick,
            hoveredAnnotationId,
            onAnnotationHover,
          )}
        </p>
      )}
    </div>
  );
}

export default function Reader({
  doc,
  userId,
  documentId,
  onBack,
}: {
  doc: TextDocument;
  userId?: string;
  documentId?: string;
  onBack?: () => void;
}) {
  const articleRef = useRef<HTMLElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hoveredAnnotationId, setHoveredAnnotationId] = useState<
    string | null
  >(null);
  const [annColor, setAnnColor] = useState<(typeof ANNOTATION_COLORS)[number]>(
    () =>
      ANNOTATION_COLORS.find(
        (c) => c.bg === localStorage.getItem("annotationColor"),
      ) ?? ANNOTATION_COLORS[0],
  );
  useEffect(() => {
    if (!settingsOpen) return;
    function onOutsideClick(e: MouseEvent) {
      if (!settingsRef.current?.contains(e.target as Node))
        setSettingsOpen(false);
    }
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, [settingsOpen]);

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

  const {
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
  } = useReaderState({
    selection,
    clearSelection,
    annotations,
    addAnnotation,
    refetch,
    articleRef,
    paraData,
    docContent: doc.content,
    userId: userId ?? "",
    documentId,
  });

  useEffect(() => {
    if (!activeAnnotation) return;
    function onMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (settingsRef.current?.contains(target)) return;
      if (target.closest("[data-annotation-note]")) return;
      setActiveAnnotation(null);
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [activeAnnotation, setActiveAnnotation]);

  return (
    <div
      className="min-h-screen bg-[#faf9f6]"
      style={
        {
          "--ann-bg": annColor.bg,
          "--ann-active": annColor.active,
        } as React.CSSProperties
      }
    >
      <SelectionPopover
        selection={effectiveSelection}
        onClose={handlePopoverClose}
        onExpand={handleExpand}
        loading={minimalLoading}
        responses={minimalResponses}
        error={minimalError}
        errorMessage={minimalErrorMessage}
        containerRef={articleRef}
      />
      <header className="fixed top-0 left-0 right-0 z-30 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between gap-4">
        {onBack ? (
          <button
            onClick={onBack}
            className="text-sm text-gray-400 font-sans hover:text-gray-700 transition-colors shrink-0"
          >
            ← Libreria
          </button>
        ) : (
          <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
            {doc.title}
          </span>
        )}

        <div className="relative shrink-0" ref={settingsRef}>
          <button
            onClick={() => setSettingsOpen((v) => !v)}
            className="p-1.5 text-gray-400 hover:text-gray-700 transition-colors rounded"
            aria-label="Colore annotazioni"
          >
            <Settings size={15} />
          </button>
          {settingsOpen && (
            <div className="absolute right-0 top-full mt-2 bg-white border border-gray-200 rounded-xl shadow-lg p-3 flex flex-col gap-2 z-20">
              <span className="text-[0.7rem] text-gray-400 font-sans uppercase tracking-wide">
                Colore annotazioni
              </span>
              <div className="flex gap-2">
                {ANNOTATION_COLORS.map((color) => (
                  <Tooltip key={color.bg}>
                    <TooltipTrigger
                      render={
                        <button
                          onClick={() => {
                            setAnnColor(color);
                            localStorage.setItem("annotationColor", color.bg);
                            setSettingsOpen(false);
                          }}
                          className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                          style={{
                            backgroundColor: color.active,
                            borderColor:
                              annColor.bg === color.bg
                                ? "#6b7280"
                                : "transparent",
                          }}
                        />
                      }
                    />
                    <TooltipContent>{color.label}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="pt-16 pb-20 px-6 grid gap-x-6 [grid-template-columns:minmax(0,1fr)_min(65ch,100%)_minmax(0,1fr)]">
        <article
          ref={articleRef}
          className="relative w-full [grid-column:2] [grid-row:1] [overflow-anchor:none]"
        >
          <div className="mt-10 mb-8">
            <h1 className="font-serif text-2xl font-bold text-gray-900 mb-1">
              {doc.title}
            </h1>
          </div>

          <div className="space-y-5">
            {paraData.map((para, i) => {
              if (i === expandedParaIndex && expandedState) {
                return (
                  <SplitParagraph
                    key={i}
                    para={para}
                    paraIndex={i}
                    splitOffset={expandedState.splitOffset}
                    highlight={{
                      absoluteStart: expandedState.selection.absoluteStart,
                      absoluteEnd: expandedState.selection.absoluteEnd,
                      style: "selection",
                    }}
                    annotations={annotations}
                    onAnnotationClick={handleAnnotationClick}
                    hoveredAnnotationId={hoveredAnnotationId}
                    onAnnotationHover={setHoveredAnnotationId}
                    panel={
                      <InlinePanel
                        selection={expandedState.selection}
                        annotationId={expandedState.annotationId}
                        onClose={handlePanelClose}
                        initialMode={expandedState.initialMode}
                        initialPastInteractions={
                          expandedState.initialPastInteractions
                        }
                      />
                    }
                  />
                );
              }
              const overlapsExpandedSelection =
                expandedState &&
                expandedState.selection.absoluteStart <
                  para.start + para.content.length &&
                expandedState.selection.absoluteEnd > para.start;
              if (overlapsExpandedSelection && expandedState) {
                return (
                  <p key={i} data-para-index={i} className={PARA_CLASS}>
                    {renderHighlightedParagraph(
                      para,
                      expandedState.selection.absoluteStart,
                      expandedState.selection.absoluteEnd,
                      "var(--selection-bg)",
                      "py-[0.4em]",
                      annotations,
                      handleAnnotationClick,
                      hoveredAnnotationId,
                      setHoveredAnnotationId,
                      expandedState.annotationId,
                    )}
                  </p>
                );
              }
              const overlapsActiveAnnotation =
                activeAnnotation &&
                activeAnnotation.annotation.startOffset <
                  para.start + para.content.length &&
                activeAnnotation.annotation.endOffset > para.start;
              if (overlapsActiveAnnotation && activeAnnotation) {
                return (
                  <p key={i} data-para-index={i} className={PARA_CLASS}>
                    {renderHighlightedParagraph(
                      para,
                      activeAnnotation.annotation.startOffset,
                      activeAnnotation.annotation.endOffset,
                      "var(--ann-active)",
                      "",
                      annotations,
                      handleAnnotationClick,
                      hoveredAnnotationId,
                      setHoveredAnnotationId,
                      activeAnnotation.annotation.id,
                      activeAnnotation.annotation.id,
                    )}
                  </p>
                );
              }
              return (
                <p key={i} data-para-index={i} className={PARA_CLASS}>
                  {renderAnnotatedText(
                    para.content,
                    para.start,
                    annotations,
                    handleAnnotationClick,
                    hoveredAnnotationId,
                    setHoveredAnnotationId,
                  )}
                </p>
              );
            })}
          </div>
        </article>

        {activeAnnotation && (
          <div className="relative [grid-column:3] [grid-row:1]">
            <div
              className="absolute z-10 w-full"
              style={{ top: activeAnnotation.cardTop }}
            >
              <AnnotationNote
                annotation={
                  annotations.find(
                    (a) => a.id === activeAnnotation.annotation.id,
                  ) ?? activeAnnotation.annotation
                }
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
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
