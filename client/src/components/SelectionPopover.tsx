import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type React from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import { useClickOutside } from "../hooks/useClickOutside";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HEADER_HEIGHT } from "../lib/layout";
import Skeleton from "react-loading-skeleton";
import type { LogEvent } from "../hooks/useAnalytics";

const GAP = 8;
const MARGIN = 12;
const LONG_SELECTION_THRESHOLD = 200;

function computePosition(
  rect: DOMRect,
  flipAbove: boolean,
  containerRef?: React.RefObject<HTMLElement | null>,
) {
  const columnWidth =
    containerRef?.current?.getBoundingClientRect().width ??
    window.innerWidth - 2 * MARGIN;
  const minWidth = Math.min(rect.width, columnWidth);
  const left = Math.min(
    Math.max(rect.left, MARGIN),
    window.innerWidth - minWidth - MARGIN,
  );
  // top/bottom are relative to the container which starts at HEADER_HEIGHT
  const vertical = flipAbove
    ? { bottom: window.innerHeight - rect.top + GAP }
    : { top: rect.bottom + GAP - HEADER_HEIGHT };
  return {
    position: "absolute" as const,
    left,
    minWidth,
    maxWidth: columnWidth,
    ...vertical,
  };
}

// Anchored to the selection's own rect (not the popover's), so it stays at the
// selection's height even when the popover flips above/below to stay on-screen.
// Selections long enough to trigger this are wrapped across lines, so their rect's
// left edge always sits at the article column's left edge (left of viewport center) —
// the toast can simply always go on the right.
function computeToastPosition(rect: DOMRect) {
  return {
    position: "absolute" as const,
    top: rect.top - HEADER_HEIGHT,
    left: rect.right + GAP,
  };
}

export default function SelectionPopover({
  selection,
  onClose,
  onExpand,
  loading,
  responses,
  error,
  errorMessage,
  containerRef,
  logEvent,
  documentId,
}: {
  selection: TextSelection | null;
  onClose: () => void;
  onExpand: () => void;
  loading: boolean;
  responses: { it: string } | null;
  error: boolean;
  errorMessage: string;
  containerRef?: React.RefObject<HTMLElement | null>;
  logEvent: LogEvent;
  documentId?: string;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [liveRect, setLiveRect] = useState<DOMRect | null>(null);
  const [flipAbove, setFlipAbove] = useState(false);
  const [showLongSelectionToast, setShowLongSelectionToast] = useState(false);
  const isLongSelection =
    !!selection && selection.selectedText.length > LONG_SELECTION_THRESHOLD;

  useEffect(() => {
    setShowLongSelectionToast(isLongSelection);
    if (isLongSelection && selection) {
      logEvent(
        "long_selection_warning_shown",
        { length: selection.selectedText.length },
        documentId,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, isLongSelection]);

  // Dismiss as soon as the user does anything else, rather than on a timer.
  useEffect(() => {
    if (!showLongSelectionToast) return;
    const dismiss = () => {
      setShowLongSelectionToast(false);
      logEvent(
        "long_selection_warning_dismissed",
        { method: "auto" },
        documentId,
      );
    };
    document.addEventListener("mousedown", dismiss);
    document.addEventListener("keydown", dismiss);
    window.addEventListener("scroll", dismiss, { passive: true });
    return () => {
      document.removeEventListener("mousedown", dismiss);
      document.removeEventListener("keydown", dismiss);
      window.removeEventListener("scroll", dismiss);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLongSelectionToast]);

  useEffect(() => {
    setLiveRect(selection ? selection.rect : null);
  }, [selection]);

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

  // Reset to below whenever a new selection is made
  useLayoutEffect(() => {
    setFlipAbove(false);
  }, [selection]);

  // After each render, check whether the popover should flip above or return below
  useLayoutEffect(() => {
    if (!popoverRef.current || !liveRect) return;
    const popoverHeight = popoverRef.current.getBoundingClientRect().height;
    if (!flipAbove) {
      const { bottom } = popoverRef.current.getBoundingClientRect();
      if (bottom > window.innerHeight - GAP) setFlipAbove(true);
    } else {
      if (liveRect.bottom + GAP + popoverHeight + GAP <= window.innerHeight) {
        setFlipAbove(false);
      }
    }
  }, [flipAbove, liveRect, loading, responses]);

  useClickOutside(popoverRef, onClose, { enabled: !!selection });

  if (!selection || !liveRect) return null;

  // card px-3 (24px) + gap-2 (8px) + button w-6 (24px) = 56px of non-text horizontal space
  const skeletonWidth = Math.max(20, liveRect.width - 56);

  return (
    <div
      className="fixed z-50 overflow-hidden pointer-events-none"
      style={{ top: HEADER_HEIGHT, left: 0, right: 0, bottom: 0 }}
    >
      {showLongSelectionToast && (
        <div
          data-selection-toast
          onMouseDown={(e) => e.preventDefault()}
          style={computeToastPosition(liveRect)}
          className="pointer-events-auto flex w-56 items-start gap-1.5 rounded-md bg-gray-800 px-2 py-1.5 font-sans text-xs text-gray-100 shadow-md"
        >
          <p className="flex-1 leading-snug">
            Selezioni brevi aiutano a imparare meglio: tradurre frasi intere può
            rallentare l'apprendimento della lingua nel tempo.
          </p>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={() => {
              setShowLongSelectionToast(false);
              logEvent(
                "long_selection_warning_dismissed",
                { method: "close_button" },
                documentId,
              );
            }}
            className="shrink-0 text-gray-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}
      <div
        ref={popoverRef}
        onMouseDown={(e) => e.preventDefault()}
        style={computePosition(liveRect, flipAbove, containerRef)}
        className="pointer-events-auto"
      >
        <Card className="shadow-md p-0">
          <CardContent className="px-2 relative">
            {loading ? (
              <Skeleton height={14} width={skeletonWidth} />
            ) : (
              <div>
                <p className="font-serif text-base leading-[1.8] text-gray-700 pr-6">
                  {error ? errorMessage : (responses?.it ?? "")}
                </p>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        data-tour="popover-expand"
                        className="absolute bottom-0.5 right-1 h-6 w-6 text-gray-400 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                        onClick={onExpand}
                      />
                    }
                  >
                    ⤢
                  </TooltipTrigger>
                  <TooltipContent side="right">Approfondisci</TooltipContent>
                </Tooltip>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
