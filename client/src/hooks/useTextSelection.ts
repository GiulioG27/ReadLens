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

function findDomPosition(paraEl: Element, charOffset: number): { node: Node; offset: number } | null {
  const walker = document.createTreeWalker(paraEl, NodeFilter.SHOW_TEXT);
  let remaining = charOffset;
  let node = walker.nextNode();
  while (node) {
    const len = node.textContent!.length;
    if (remaining <= len) return { node, offset: remaining };
    remaining -= len;
    node = walker.nextNode();
  }
  return null;
}

export function useTextSelection(
  articleRef: RefObject<HTMLElement | null>,
  paraData: { content: string; start: number }[],
  textContent: string
): { selection: TextSelection | null; clearSelection: () => void } {
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const skipNextMouseUpRef = useRef(false);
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
    const handleMouseUp = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest?.("[data-language-switch]")) return;
      // Chrome delays selection collapse until after mouseup on selected text; track skip explicitly.
      if (skipNextMouseUpRef.current) {
        skipNextMouseUpRef.current = false;
        if (!mouseDraggedRef.current) return; // skip click-dismiss, but allow drag-to-reselect
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;

      const rawText = sel.toString();
      const selectedText = rawText.trim();
      if (!selectedText || !/\p{L}/u.test(selectedText)) return;

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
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

      const isWordChar = (ch: string) => /[\p{L}\p{N}]/u.test(ch);
      let finalStart = absoluteStart;
      while (finalStart > 0 && isWordChar(textContent[finalStart - 1])) finalStart--;
      let finalEnd = absoluteEnd;
      while (finalEnd < textContent.length && isWordChar(textContent[finalEnd])) finalEnd++;

      if (finalStart !== absoluteStart || finalEnd !== absoluteEnd) {
        const startPos = findDomPosition(startParaEl, finalStart - paraData[startParaIndex].start);
        const endPos = findDomPosition(endParaEl, finalEnd - paraData[endParaIndex].start);
        if (startPos && endPos) {
          const expandedRange = document.createRange();
          expandedRange.setStart(startPos.node, startPos.offset);
          expandedRange.setEnd(endPos.node, endPos.offset);
          sel.removeAllRanges();
          sel.addRange(expandedRange);
        } else {
          // Expansion target is outside the visible DOM (e.g. split paragraph) — keep original bounds
          finalStart = absoluteStart;
          finalEnd = absoluteEnd;
        }
      }

      const finalText = textContent.slice(finalStart, finalEnd);

      const contextStart = Math.max(0, finalStart - CONTEXT_CHARS);
      const contextEnd = Math.min(textContent.length, finalEnd + CONTEXT_CHARS);
      const context = textContent.slice(contextStart, contextEnd);

      const newSelection: TextSelection = { selectedText: finalText, context, absoluteStart: finalStart, absoluteEnd: finalEnd, rect };
      setSelection((prev) =>
        prev?.absoluteStart === finalStart && prev?.absoluteEnd === finalEnd
          ? prev
          : newSelection,
      );
      if (import.meta.env.DEV) console.log("selection:", newSelection);
    };

    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  }, [paraData, textContent, articleRef]);

  return { selection, clearSelection };
}
