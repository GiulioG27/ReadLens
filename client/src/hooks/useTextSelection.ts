import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const CONTEXT_CHARS = 60;

export type TextSelection = {
  selectedText: string;
  context: string;
  absoluteStart: number;
  absoluteEnd: number;
  rect: DOMRect;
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
): { selection: TextSelection | null; clearSelection: () => void } {
  const [selection, setSelection] = useState<TextSelection | null>(null);
  // Prevents the mouseup that immediately follows a close-click from re-opening the popover.
  // Chrome delays collapsing the selection until after mouseup when clicking on selected text,
  // so we can't rely on isCollapsed being true in the handler.
  const skipNextMouseUpRef = useRef(false);
  // True if the mouse moved between the last mousedown and mouseup (i.e. a drag, not a click).
  const mouseDraggedRef = useRef(false);

  const clearSelection = useCallback(() => {
    skipNextMouseUpRef.current = true;
    setSelection(null);
  }, []);

  useEffect(() => {
    const onMouseDown = () => { mouseDraggedRef.current = false; };
    const onMouseMove = () => { mouseDraggedRef.current = true; };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mousemove", onMouseMove);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
    };
  }, []);

  useEffect(() => {
    const handleMouseUp = () => {
      if (skipNextMouseUpRef.current) {
        skipNextMouseUpRef.current = false;
        // Only skip click-to-dismiss. If the user dragged to a new selection, fall through.
        if (!mouseDraggedRef.current) return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;

      const rawText = sel.toString();
      const selectedText = rawText.trim();
      if (!selectedText) return;

      const range = sel.getRangeAt(0);
      const articleEl = articleRef.current;

      const startParaIndex = findParaIndex(range.startContainer, articleEl);
      const endParaIndex = findParaIndex(range.endContainer, articleEl);
      if (startParaIndex < 0 || endParaIndex < 0) return;

      const startParaEl = articleEl?.querySelector(`[data-para-index="${startParaIndex}"]`);
      const endParaEl = articleEl?.querySelector(`[data-para-index="${endParaIndex}"]`);
      if (!startParaEl || !endParaEl) return;

      const rawStart =
        paraData[startParaIndex].start +
        measureOffsetFromPara(startParaEl, range.startContainer, range.startOffset);
      const rawEnd =
        paraData[endParaIndex].start +
        measureOffsetFromPara(endParaEl, range.endContainer, range.endOffset);

      const rawSlice = textContent.slice(rawStart, rawEnd);
      const leadingSpaces = rawSlice.length - rawSlice.trimStart().length;
      const trailingSpaces = rawSlice.length - rawSlice.trimEnd().length;
      const absoluteStart = rawStart + leadingSpaces;
      const absoluteEnd = rawEnd - trailingSpaces;

      const contextStart = Math.max(0, absoluteStart - CONTEXT_CHARS);
      const contextEnd = Math.min(textContent.length, absoluteEnd + CONTEXT_CHARS);
      const context = textContent.slice(contextStart, contextEnd);

      const rect = range.getBoundingClientRect();
      const newSelection: TextSelection = { selectedText, context, absoluteStart, absoluteEnd, rect };
      setSelection(newSelection);
      if (import.meta.env.DEV) console.log("selection:", newSelection);
    };

    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  }, [paraData, textContent, articleRef]);

  return { selection, clearSelection };
}
