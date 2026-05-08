import { useEffect, useRef, useState } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";

const POPOVER_WIDTH = 288;
const POPOVER_HEIGHT_ESTIMATE = 120;
const GAP = 8;
const MARGIN = 12;

const LOREM =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.";

function fakeText(selectedText: string): string {
  const len = Math.min(Math.max(selectedText.length * 3, 30), 220);
  const repeated = LOREM.repeat(Math.ceil(len / LOREM.length));
  return repeated.slice(0, len).trimEnd() + "…";
}

function computeStyle(rect: DOMRect) {
  const centerX = rect.left + rect.width / 2;
  const left = Math.min(
    Math.max(centerX - POPOVER_WIDTH / 2, MARGIN),
    window.innerWidth - POPOVER_WIDTH - MARGIN,
  );
  const showBelow =
    rect.bottom + POPOVER_HEIGHT_ESTIMATE + GAP < window.innerHeight;
  const vertical = showBelow
    ? { top: rect.bottom + GAP }
    : { bottom: window.innerHeight - rect.top + GAP };
  return { left, width: POPOVER_WIDTH, ...vertical };
}

export default function SelectionPopover({
  selection,
  language,
  onClose,
}: {
  selection: TextSelection | null;
  language: Language;
  onClose: () => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [liveRect, setLiveRect] = useState<DOMRect | null>(null);

  // Sync liveRect when selection changes
  useEffect(() => {
    setLiveRect(selection ? selection.rect : null);
  }, [selection]);

  // Re-read rect from the live DOM range on scroll so the popover follows the text
  useEffect(() => {
    if (!selection) return;
    const handleScroll = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
      setLiveRect(sel.getRangeAt(0).getBoundingClientRect());
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [selection]);

  // Close when clicking outside the popover
  useEffect(() => {
    if (!selection) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (!popoverRef.current?.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [selection, onClose]);

  if (!selection || !liveRect) return null;

  const label = language === "it" ? "Traduzione:" : "Meaning:";

  return (
    <div
      ref={popoverRef}
      onMouseDown={(e) => e.preventDefault()}
      style={computeStyle(liveRect)}
      className="fixed z-9 bg-white border border-gray-200 rounded-lg shadow-lg p-3 flex flex-col gap-1.5"
    >
      <span className="font-sans text-xs font-semibold text-gray-400 uppercase tracking-wide">
        {label}
      </span>
      <p className="font-sans text-sm text-gray-700 leading-relaxed">
        {fakeText(selection.selectedText)}
      </p>
      <div className="flex justify-end mt-0.5">
        <button
          disabled
          className="text-gray-400 opacity-40 cursor-not-allowed text-base leading-none p-0.5 rounded hover:bg-gray-100"
          title="Expand panel"
        >
          ⤢
        </button>
      </div>
    </div>
  );
}
