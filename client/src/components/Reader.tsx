import { useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useTextSelection } from "../hooks/useTextSelection";
import { useAnnotations } from "../hooks/useAnnotations";
import { useReaderState } from "../hooks/useReaderState";
import SelectionPopover from "./SelectionPopover";
import InlinePanel from "./LevelTwoPanel/InlinePanel";
import AnnotationNote from "./AnnotationNote";
import { Button } from "@/components/ui/button";
import type { AnnotationData, Language, TextDocument } from "../types";
import { LanguageToggle } from "./LanguageToggle";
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
  splitOffset,
  highlight,
  annotations,
  onAnnotationClick,
  excludeAnnotationId,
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
  excludeAnnotationId?: string;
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
                <span className="underline decoration-2 decoration-gray-700">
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
        <LanguageToggle
          language={language}
          onChange={(lang) => onLanguageChange?.(lang)}
        />
      </header>

      <main className="pt-16 pb-20 px-6 flex justify-center">
        <article ref={articleRef} className="w-full max-w-[65ch] [overflow-anchor:none]">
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
                      language={language}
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
                  panel={
                    <AnnotationNote
                      annotation={
                        annotations.find(
                          (a) => a.id === activeAnnotation.annotation.id,
                        ) ?? activeAnnotation.annotation
                      }
                      language={language}
                      onClose={() => setActiveAnnotation(null)}
                      onDeleteAnnotation={() => {
                        removeAnnotation(
                          activeAnnotation.annotation.id,
                        ).catch(console.error);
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
        </article>
      </main>
    </div>
  );
}
