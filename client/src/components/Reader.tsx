import { useEffect, useRef, useState } from "react";
import { text } from "../data/text";

const rawParagraphs = text.content.split("\n\n");
export const paraData: { content: string; start: number }[] = [];
{
  let cursor = 0;
  for (const para of rawParagraphs) {
    if (para) paraData.push({ content: para, start: cursor });
    cursor += para.length + 2;
  }
}

const CONTEXT_CHARS = 60;

export type TextSelection = {
  selectedText: string;
  context: string;
  absoluteStart: number;
  absoluteEnd: number;
};

// Walks up the DOM from a Range boundary node to the nearest <p data-para-index>,
// bridging between the browser's selection API and our paragraph offset table.
function findParaIndex(container: Node, articleEl: HTMLElement | null): number {
  let node: Node | null = container;
  while (node && node !== articleEl) {
    if (
      node.nodeType === Node.ELEMENT_NODE &&
      (node as Element).hasAttribute("data-para-index")
    ) {
      return parseInt((node as Element).getAttribute("data-para-index")!, 10);
    }
    node = node.parentNode;
  }
  return -1;
}

// Measures char offset from the start of a <p> to an arbitrary (container, offset) point.
// Uses an auxiliary Range so it stays correct even if the <p> has multiple text-node children.
function measureOffsetFromPara(
  paraEl: Element,
  container: Node,
  offsetInNode: number
): number {
  const r = document.createRange();
  r.setStart(paraEl, 0);
  r.setEnd(container, offsetInNode);
  return r.toString().length;
}

// Document-relative bounding box (window.scrollX/Y already applied).
// Use with `position: absolute` inside a full-document container — no scroll offset needed.
export type DocumentRect = {
  top: number;
  left: number;
  bottom: number;
  right: number;
  width: number;
  height: number;
};

// Walks all Text nodes inside `root` and finds the node + local offset for a given
// paragraph-level character offset. Correct regardless of how many text nodes or
// inline elements (spans, marks, etc.) the paragraph contains.
// preferNext: when offset falls exactly on a text-node boundary, prefer the start of
// the next node (true = for Range start) over the end of the current node (false = for Range end).
function findTextNodeAtOffset(
  root: Element,
  offset: number,
  { preferNext = false } = {}
): { node: Text; localOffset: number } | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node = walker.nextNode() as Text | null;
  while (node) {
    if (remaining < node.length) return { node, localOffset: remaining };
    if (remaining === node.length) {
      if (!preferNext) return { node, localOffset: remaining };
      const next = walker.nextNode() as Text | null;
      return next ? { node: next, localOffset: 0 } : { node, localOffset: remaining };
    }
    remaining -= node.length;
    node = walker.nextNode() as Text | null;
  }
  return null;
}

// Reconstructs a live DOM Range from stored char offsets and returns a document-relative rect.
// Call this right before rendering the panel — rect always reflects the current layout.
export function getSelectionRect(
  sel: TextSelection,
  articleEl: HTMLElement
): DocumentRect | null {
  const startParaIndex = paraData.findIndex(
    (p) => p.start <= sel.absoluteStart && sel.absoluteStart < p.start + p.content.length
  );
  const endParaIndex = paraData.findIndex(
    (p) => p.start <= sel.absoluteEnd && sel.absoluteEnd < p.start + p.content.length
  );
  if (startParaIndex < 0 || endParaIndex < 0) return null;

  const startParaEl = articleEl.querySelector(`[data-para-index="${startParaIndex}"]`);
  const endParaEl = articleEl.querySelector(`[data-para-index="${endParaIndex}"]`);
  if (!startParaEl || !endParaEl) return null;

  const startPoint = findTextNodeAtOffset(
    startParaEl,
    sel.absoluteStart - paraData[startParaIndex].start,
    { preferNext: true }
  );
  const endPoint = findTextNodeAtOffset(
    endParaEl,
    sel.absoluteEnd - paraData[endParaIndex].start,
    { preferNext: false }
  );
  if (!startPoint || !endPoint) return null;

  const range = document.createRange();
  range.setStart(startPoint.node, startPoint.localOffset);
  range.setEnd(endPoint.node, endPoint.localOffset);

  const vp = range.getBoundingClientRect();
  return {
    top: vp.top + window.scrollY,
    left: vp.left + window.scrollX,
    bottom: vp.bottom + window.scrollY,
    right: vp.right + window.scrollX,
    width: vp.width,
    height: vp.height,
  };
}

export default function Reader() {
  const articleRef = useRef<HTMLElement>(null);
  const [selections, setSelections] = useState<TextSelection[]>([]);

  useEffect(() => {
    // paraData and text are module-level constants; empty deps array is correct.
    const handleMouseUp = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) return;

      const rawText = selection.toString();
      const selectedText = rawText.trim();
      if (!selectedText) return;

      const range = selection.getRangeAt(0);
      const articleEl = articleRef.current;

      const startParaIndex = findParaIndex(range.startContainer, articleEl);
      const endParaIndex = findParaIndex(range.endContainer, articleEl);
      if (startParaIndex < 0 || endParaIndex < 0) return;

      const startParaEl = articleEl!.querySelector(`[data-para-index="${startParaIndex}"]`)!;
      const endParaEl = articleEl!.querySelector(`[data-para-index="${endParaIndex}"]`)!;

      const rawStart =
        paraData[startParaIndex].start +
        measureOffsetFromPara(startParaEl, range.startContainer, range.startOffset);
      const rawEnd =
        paraData[endParaIndex].start +
        measureOffsetFromPara(endParaEl, range.endContainer, range.endOffset);

      // Align offsets with the trimmed display string so selectedText === text.content.slice(start, end)
      const leadingSpaces = rawText.length - rawText.trimStart().length;
      const trailingSpaces = rawText.length - rawText.trimEnd().length;
      const absoluteStart = rawStart + leadingSpaces;
      const absoluteEnd = rawEnd - trailingSpaces;

      const contextStart = Math.max(0, absoluteStart - CONTEXT_CHARS);
      const contextEnd = Math.min(text.content.length, absoluteEnd + CONTEXT_CHARS);
      const context = text.content.slice(contextStart, contextEnd);

      const newSelection: TextSelection = { selectedText, context, absoluteStart, absoluteEnd };
      setSelections((prev) => [...prev, newSelection]);
      if (import.meta.env.DEV) console.log("selection:", newSelection);
    };

    const el = articleRef.current;
    el?.addEventListener("mouseup", handleMouseUp);
    return () => el?.removeEventListener("mouseup", handleMouseUp);
  }, []);

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
          {text.title}
        </span>
        <button
          disabled
          className="text-xs font-sans border border-gray-300 rounded px-2 py-1 text-gray-400 cursor-default select-none"
        >
          IT / EN
        </button>
      </header>

      <main className="pt-16 pb-20 px-6 flex justify-center">
        <article ref={articleRef} className="w-full max-w-[65ch]">
          <div className="mt-10 mb-8">
            <h1 className="font-serif text-2xl font-bold text-gray-900 mb-1">
              {text.title}
            </h1>
            <p className="font-sans text-sm text-gray-500">{text.author}</p>
          </div>

          <div className="space-y-5">
            {paraData.map((para, i) => (
              <p
                key={i}
                data-para-index={i}
                className="font-serif text-[1.125rem] leading-[1.8] text-gray-800 text-justify"
              >
                {para.content}
              </p>
            ))}
          </div>
        </article>
      </main>
    </div>
  );
}
