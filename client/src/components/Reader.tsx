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
    if (localStart < pos) continue; // overlapping/duplicate annotation — already rendered
    if (localStart > pos) nodes.push(content.slice(pos, localStart));
    nodes.push(
      <span
        key={ann.id}
        className="cursor-pointer [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
        style={{ backgroundColor: "var(--ann-bg)" }}
        onMouseEnter={(e) =>
          (e.currentTarget.style.backgroundColor = "var(--ann-active)")
        }
        onMouseLeave={(e) =>
          (e.currentTarget.style.backgroundColor = "var(--ann-bg)")
        }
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
  splitOffset,
  highlight,
  annotations,
  onAnnotationClick,
  excludeAnnotationId,
  panel,
  noteMode,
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
  excludeAnnotationId?: string;
  panel: ReactNode;
  noteMode?: "inline" | "margin";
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

  if (noteMode === "margin") {
    return (
      <p data-para-index={paraIndex} className={PARA_CLASS}>
        {localHighlightStart !== null && localHighlightEnd !== null ? (
          <>
            {renderAnnotatedText(
              before.slice(0, localHighlightStart),
              para.start,
              annotations,
              onAnnotationClick,
              excludeAnnotationId,
            )}
            {localHighlightEnd > localHighlightStart && (
              <span
                className="[-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
                style={{ backgroundColor: "var(--ann-active)" }}
              >
                {before.slice(localHighlightStart, localHighlightEnd)}
              </span>
            )}
            {renderAnnotatedText(
              before.slice(localHighlightEnd),
              para.start + localHighlightEnd,
              annotations,
              onAnnotationClick,
              excludeAnnotationId,
            )}
          </>
        ) : (
          renderAnnotatedText(
            before,
            para.start,
            annotations,
            onAnnotationClick,
            excludeAnnotationId,
          )
        )}
        {renderAnnotatedText(
          after,
          splitOffset,
          annotations,
          onAnnotationClick,
          excludeAnnotationId,
        )}
      </p>
    );
  }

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
              excludeAnnotationId,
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
              excludeAnnotationId,
            )}
          </>
        ) : (
          renderAnnotatedText(
            before,
            para.start,
            annotations,
            onAnnotationClick,
            excludeAnnotationId,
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
            excludeAnnotationId,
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
  const [annColor, setAnnColor] = useState<(typeof ANNOTATION_COLORS)[number]>(
    () =>
      ANNOTATION_COLORS.find(
        (c) => c.bg === localStorage.getItem("annotationColor"),
      ) ?? ANNOTATION_COLORS[0],
  );
  const [noteMode, setNoteMode] = useState<"inline" | "margin">(
    () => (localStorage.getItem("noteMode") as "inline" | "margin") ?? "inline",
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
              <div className="border-t border-gray-100 pt-2 flex flex-col gap-1.5">
                <span className="text-[0.7rem] text-gray-400 font-sans uppercase tracking-wide">
                  Posizione note
                </span>
                <div className="flex gap-1.5">
                  {(["inline", "margin"] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => {
                        setNoteMode(mode);
                        localStorage.setItem("noteMode", mode);
                      }}
                      className={`text-xs font-sans px-2.5 py-1 rounded-lg border transition-colors ${
                        noteMode === mode
                          ? "bg-gray-800 text-white border-gray-800"
                          : "text-gray-500 border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      {mode === "inline" ? "In linea" : "A margine"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="pt-16 pb-20 px-6 flex justify-center">
        <article
          ref={articleRef}
          className="relative w-full max-w-[65ch] [overflow-anchor:none]"
        >
          <div className="mt-10 mb-8">
            <h1 className="font-serif text-2xl font-bold text-gray-900 mb-1">
              {doc.title}
            </h1>
          </div>

          <div className="space-y-5">
            {paraData.map((para, i) =>
              i === expandedParaIndex && expandedState ? (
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
              ) : i === activeAnnotation?.paraIndex && activeAnnotation ? (
                <SplitParagraph
                  key={i}
                  para={para}
                  paraIndex={i}
                  splitOffset={activeAnnotation.splitOffset}
                  highlight={{
                    absoluteStart: activeAnnotation.annotation.startOffset,
                    absoluteEnd: activeAnnotation.annotation.endOffset,
                    style: "annotation",
                  }}
                  annotations={annotations}
                  onAnnotationClick={handleAnnotationClick}
                  excludeAnnotationId={activeAnnotation.annotation.id}
                  noteMode={noteMode}
                  panel={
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
                  }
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

          {noteMode === "margin" && activeAnnotation && (
            <div
              className={`absolute z-10 w-96 ${
                activeAnnotation.side === "right"
                  ? "left-[calc(100%+1.5rem)]"
                  : "right-[calc(100%+1.5rem)]"
              }`}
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
          )}
        </article>
      </main>
    </div>
  );
}
