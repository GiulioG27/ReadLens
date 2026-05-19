import { useEffect, useMemo, useRef, useState } from "react";
import { text } from "../data/text";
import { useTextSelection } from "../hooks/useTextSelection";
import type { TextSelection } from "../hooks/useTextSelection";
import SelectionPopover from "./SelectionPopover";
import InlinePanel from "./LevelTwoPanel/InlinePanel";
import { Button } from "@/components/ui/button";
import type { Language, TextDocument } from "../types";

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
  selection: TextSelection,
  articleEl: HTMLElement,
  paraData: { content: string; start: number }[],
): number {
  let splitOffset = selection.absoluteEnd;
  const articleRect = articleEl.getBoundingClientRect();
  const caretRange = document.caretRangeFromPoint(
    articleRect.right - 2,
    selection.rect.bottom - 2,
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
      if (computed >= selection.absoluteEnd) splitOffset = computed;
    }
  }
  return splitOffset;
}

function SplitParagraph({
  para,
  paraIndex,
  expandedState,
  language,
  onClose,
}: {
  para: { content: string; start: number };
  paraIndex: number;
  expandedState: { selection: TextSelection; splitOffset: number };
  language: Language;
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
        {before.slice(0, selStart)}
        <span
          className="py-[0.4em] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
          style={{ backgroundColor: "var(--selection-bg)" }}
        >
          {before.slice(selStart, selEnd)}
        </span>
        {before.slice(selEnd)}
      </p>
      <div className="mt-2">
        <InlinePanel
          selection={expandedState.selection}
          language={language}
          onClose={onClose}
        />
      </div>
      {after && <p className={`mt-5 ${PARA_CLASS}`}>{after}</p>}
    </div>
  );
}

export default function Reader({
  doc = text,
  language = "en",
  onLanguageChange,
  userId,
}: {
  doc?: TextDocument;
  language?: Language;
  onLanguageChange?: (language: Language) => void;
  userId?: string;
}) {
  const articleRef = useRef<HTMLElement>(null);
  const paraData = useMemo(() => buildParaData(doc.content), [doc.content]);
  const { selection, clearSelection } = useTextSelection(
    articleRef,
    paraData,
    doc.content,
  );
  const [expandedState, setExpandedState] = useState<{
    selection: TextSelection;
    splitOffset: number;
  } | null>(null);

  useEffect(() => {
    if (selection && expandedState) setExpandedState(null);
  }, [selection]);

  function handleExpand() {
    if (!selection || !articleRef.current) return;
    const splitOffset = computeSplitOffset(
      selection,
      articleRef.current,
      paraData,
    );
    setExpandedState({ selection, splitOffset });
    clearSelection();
  }

  function handlePanelClose() {
    setExpandedState(null);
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
        selection={selection}
        language={language}
        onClose={clearSelection}
        onExpand={handleExpand}
        userId={userId ?? ""}
      />
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
          {doc.title}
        </span>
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
                  onClose={handlePanelClose}
                />
              ) : (
                <p key={i} data-para-index={i} className={PARA_CLASS}>
                  {para.content}
                </p>
              ),
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
