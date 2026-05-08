import { useEffect, useState } from "react";
import type { RefObject } from "react";

const CONTEXT_CHARS = 60;

export type TextSelection = {
  selectedText: string;
  context: string;
  absoluteStart: number;
  absoluteEnd: number;
};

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

export function useTextSelection(
  articleRef: RefObject<HTMLElement | null>,
  paraData: { content: string; start: number }[],
  textContent: string
): TextSelection[] {
  const [selections, setSelections] = useState<TextSelection[]>([]);

  useEffect(() => {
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

      const leadingSpaces = rawText.length - rawText.trimStart().length;
      const trailingSpaces = rawText.length - rawText.trimEnd().length;
      const absoluteStart = rawStart + leadingSpaces;
      const absoluteEnd = rawEnd - trailingSpaces;

      const contextStart = Math.max(0, absoluteStart - CONTEXT_CHARS);
      const contextEnd = Math.min(textContent.length, absoluteEnd + CONTEXT_CHARS);
      const context = textContent.slice(contextStart, contextEnd);

      const newSelection: TextSelection = { selectedText, context, absoluteStart, absoluteEnd };
      setSelections((prev) => [...prev, newSelection]);
      if (import.meta.env.DEV) console.log("selection:", newSelection);
    };

    const el = articleRef.current;
    el?.addEventListener("mouseup", handleMouseUp);
    return () => el?.removeEventListener("mouseup", handleMouseUp);
  }, []); // paraData, textContent, and articleRef are all stable module-level values

  return selections;
}
