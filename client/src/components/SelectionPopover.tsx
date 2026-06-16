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

const GAP = 8;
const MARGIN = 12;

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

export default function SelectionPopover({
  selection,
  onClose,
  onExpand,
  loading,
  responses,
  error,
  containerRef,
}: {
  selection: TextSelection | null;
  onClose: () => void;
  onExpand: () => void;
  loading: boolean;
  responses: { it: string } | null;
  error: boolean;
  containerRef?: React.RefObject<HTMLElement | null>;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [liveRect, setLiveRect] = useState<DOMRect | null>(null);
  const [flipAbove, setFlipAbove] = useState(false);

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
              <p className="font-serif text-base leading-[1.8] text-gray-700 pr-7">
                {error ? "Errore di rete." : (responses?.it ?? "")}
              </p>
            )}
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    className="absolute bottom-0 right-1 h-6 w-6 text-gray-400 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                    onClick={onExpand}
                  />
                }
              >
                ⤢
              </TooltipTrigger>
              <TooltipContent side="right">Approfondisci</TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
