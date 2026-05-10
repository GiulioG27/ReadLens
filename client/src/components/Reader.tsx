import { useEffect, useMemo, useRef, useState } from "react";
import { text } from "../data/text";
import { useTextSelection } from "../hooks/useTextSelection";
import type { TextSelection } from "../hooks/useTextSelection";
import SelectionPopover from "./SelectionPopover";
import LevelTwoPanel from "./LevelTwoPanel";
import { Button } from "@/components/ui/button";

// export type { TextSelection };

export type TextDocument = { title: string; author: string; content: string };
export type Language = "it" | "en";

function buildParaData(content: string): { content: string; start: number }[] {
  const rawParagraphs = content.split("\n\n");
  const data: { content: string; start: number }[] = [];
  let cursor = 0;
  for (const para of rawParagraphs) {
    if (para) data.push({ content: para, start: cursor });
    cursor += para.length + 2;
  }
  return data;
}

// --- Unused until the inline panel is built ---

// export type DocumentRect = {
//   top: number;
//   left: number;
//   bottom: number;
//   right: number;
//   width: number;
//   height: number;
// };

// function findTextNodeAtOffset(
//   root: Element,
//   offset: number,
//   { preferNext = false } = {}
// ): { node: Text; localOffset: number } | null {
//   const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
//   let remaining = offset;
//   let node = walker.nextNode() as Text | null;
//   while (node) {
//     if (remaining < node.length) return { node, localOffset: remaining };
//     if (remaining === node.length) {
//       if (!preferNext) return { node, localOffset: remaining };
//       const next = walker.nextNode() as Text | null;
//       return next ? { node: next, localOffset: 0 } : { node, localOffset: remaining };
//     }
//     remaining -= node.length;
//     node = walker.nextNode() as Text | null;
//   }
//   return null;
// }

// export function getSelectionRect(
//   sel: TextSelection,
//   articleEl: HTMLElement
// ): DocumentRect | null {
//   const startParaIndex = paraData.findIndex(
//     (p) => p.start <= sel.absoluteStart && sel.absoluteStart < p.start + p.content.length
//   );
//   const endParaIndex = paraData.findIndex(
//     (p) => p.start <= sel.absoluteEnd && sel.absoluteEnd < p.start + p.content.length
//   );
//   if (startParaIndex < 0 || endParaIndex < 0) return null;

//   const startParaEl = articleEl.querySelector(`[data-para-index="${startParaIndex}"]`);
//   const endParaEl = articleEl.querySelector(`[data-para-index="${endParaIndex}"]`);
//   if (!startParaEl || !endParaEl) return null;

//   const startPoint = findTextNodeAtOffset(
//     startParaEl,
//     sel.absoluteStart - paraData[startParaIndex].start,
//     { preferNext: true }
//   );
//   const endPoint = findTextNodeAtOffset(
//     endParaEl,
//     sel.absoluteEnd - paraData[endParaIndex].start,
//     { preferNext: false }
//   );
//   if (!startPoint || !endPoint) return null;

//   const range = document.createRange();
//   range.setStart(startPoint.node, startPoint.localOffset);
//   range.setEnd(endPoint.node, endPoint.localOffset);

//   const vp = range.getBoundingClientRect();
//   return {
//     top: vp.top + window.scrollY,
//     left: vp.left + window.scrollX,
//     bottom: vp.bottom + window.scrollY,
//     right: vp.right + window.scrollX,
//     width: vp.width,
//     height: vp.height,
//   };
// }

// --- End unused ---

export default function Reader({
  doc = text,
  language = "it",
  onLanguageChange,
}: {
  doc?: TextDocument;
  language?: Language;
  onLanguageChange?: (language: Language) => void;
}) {
  const articleRef = useRef<HTMLElement>(null);
  const paraData = useMemo(() => buildParaData(doc.content), [doc.content]);
  const { selection, clearSelection } = useTextSelection(articleRef, paraData, doc.content);
  const [expandedState, setExpandedState] = useState<{
    selection: TextSelection;
    splitOffset: number;
  } | null>(null);

  useEffect(() => {
    if (selection && expandedState) setExpandedState(null);
  }, [selection]);

  function handleExpand() {
    if (!selection || !articleRef.current) return;

    // Default: split right at the selection end
    let splitOffset = selection.absoluteEnd;

    // Probe the right edge of the text column at the y-level of the selection's
    // last visible line to find where that line wraps in the DOM.
    const articleRect = articleRef.current.getBoundingClientRect();
    const caretRange = document.caretRangeFromPoint(
      articleRect.right - 2,
      selection.rect.bottom - 2,
    );
    if (caretRange) {
      let node: Node | null = caretRange.startContainer;
      let paraEl: Element | null = null;
      while (node && node !== articleRef.current) {
        if (node.nodeType === Node.ELEMENT_NODE && (node as Element).hasAttribute("data-para-index")) {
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
        // Only use the probed offset if it's at or after the selection end
        if (computed >= selection.absoluteEnd) splitOffset = computed;
      }
    }

    setExpandedState({ selection, splitOffset });
    clearSelection();
  }

  function handlePanelClose() {
    setExpandedState(null);
  }

  const expandedParaIndex = expandedState
    ? paraData.findIndex(
        (_, i) =>
          expandedState.selection.absoluteEnd >= paraData[i].start &&
          (i === paraData.length - 1 || expandedState.selection.absoluteEnd < paraData[i + 1].start)
      )
    : -1;

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <SelectionPopover selection={selection} language={language} onClose={clearSelection} onExpand={handleExpand} />
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
          {doc.title}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onLanguageChange?.(language === "it" ? "en" : "it")}
          className="text-xs font-sans select-none"
        >
          <span className={language === "it" ? "font-bold text-gray-900" : "text-gray-400"}>IT</span>
          <span className="text-gray-400"> / </span>
          <span className={language === "en" ? "font-bold text-gray-900" : "text-gray-400"}>EN</span>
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
            {paraData.map((para, i) => {
              const isExpanded = i === expandedParaIndex && expandedState != null;
              const paraClass = "font-serif text-[1.125rem] leading-[1.8] text-gray-800 text-justify";

              if (!isExpanded) {
                return (
                  <p key={i} data-para-index={i} className={paraClass}>
                    {para.content}
                  </p>
                );
              }

              const localOffset = expandedState!.splitOffset - para.start;
              const before = para.content.slice(0, localOffset);
              const after = para.content.slice(localOffset);

              return (
                <div key={i}>
                  <p data-para-index={i} className={paraClass}>{before}</p>
                  <div className="mt-5">
                    <LevelTwoPanel
                      selection={expandedState!.selection}
                      language={language}
                      onClose={handlePanelClose}
                    />
                  </div>
                  {after && <p className={`mt-5 ${paraClass}`}>{after}</p>}
                </div>
              );
            })}
          </div>
        </article>
      </main>
    </div>
  );
}
