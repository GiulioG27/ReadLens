import { useEffect, useRef, useState } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { AnnotationData, Language } from "../types";
import { useClickOutside } from "../hooks/useClickOutside";
import { useMinimalExplanation } from "../hooks/useMinimalExplanation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HEADER_HEIGHT } from "../lib/layout";
import Skeleton from "react-loading-skeleton";

const POPOVER_WIDTH = 288;
const POPOVER_HEIGHT_ESTIMATE = 120;
const GAP = 8;
const MARGIN = 12;

function computePosition(rect: DOMRect) {
  const centerX = rect.left + rect.width / 2;
  const left = Math.min(
    Math.max(centerX - POPOVER_WIDTH / 2, MARGIN),
    window.innerWidth - POPOVER_WIDTH - MARGIN,
  );
  const showBelow =
    rect.bottom + POPOVER_HEIGHT_ESTIMATE + GAP < window.innerHeight;
  // top/bottom are relative to the clipping container (which starts at HEADER_HEIGHT)
  const vertical = showBelow
    ? { top: rect.bottom + GAP - HEADER_HEIGHT }
    : { bottom: window.innerHeight - rect.top + GAP };
  return {
    position: "absolute" as const,
    left,
    width: POPOVER_WIDTH,
    ...vertical,
  };
}

export default function SelectionPopover({
  selection,
  language,
  onClose,
  onExpand,
  userId,
  onAnnotationCreated,
}: {
  selection: TextSelection | null;
  language: Language;
  onClose: () => void;
  onExpand: () => void;
  userId: string;
  onAnnotationCreated: (ann: AnnotationData) => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [liveRect, setLiveRect] = useState<DOMRect | null>(null);
  const { responses, loading, error } = useMinimalExplanation(selection, userId);

  useEffect(() => {
    if (!responses || !selection) return;
    onAnnotationCreated({
      id: responses.annotationId,
      selection: selection.selectedText,
      startOffset: selection.absoluteStart,
      endOffset: selection.absoluteEnd,
      minimalResponse: { it: responses.it, en: responses.en },
    });
  }, [responses, selection, onAnnotationCreated]);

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

  useClickOutside(popoverRef, onClose, { enabled: !!selection }); //enables only if there's a selection

  if (!selection || !liveRect) return null;

  const label = language === "it" ? "Traduzione:" : "Meaning:";

  return (
    <div
      className="fixed z-50 overflow-hidden pointer-events-none"
      style={{ top: HEADER_HEIGHT, left: 0, right: 0, bottom: 0 }}
    >
      <div
        ref={popoverRef}
        onMouseDown={(e) => e.preventDefault()}
        style={computePosition(liveRect)}
        className="pointer-events-auto"
      >
        <Card className="shadow-lg p-0">
          <CardContent className="p-3 flex flex-col gap-1.5">
            <Badge
              variant="secondary"
              className="self-start text-xs uppercase tracking-wide"
            >
              {label}
            </Badge>
            {loading ? (
              <Skeleton height={16} />
            ) : (
              <p className="font-sans text-sm text-gray-700 leading-relaxed">
                {error ? "Errore di rete." : (responses?.[language] ?? "")}
              </p>
            )}
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-gray-400"
                title="Expand panel"
                onClick={onExpand}
              >
                ⤢
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
