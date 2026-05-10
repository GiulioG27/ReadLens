import { useEffect, useRef, useState } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const POPOVER_WIDTH = 288;
const POPOVER_HEIGHT_ESTIMATE = 120;
const GAP = 8;
const MARGIN = 12;
const HEADER_HEIGHT = 52;

function computePosition(rect: DOMRect) {
  const centerX = rect.left + rect.width / 2;
  const left = Math.min(
    Math.max(centerX - POPOVER_WIDTH / 2, MARGIN),
    window.innerWidth - POPOVER_WIDTH - MARGIN,
  );
  const showBelow =
    rect.bottom + POPOVER_HEIGHT_ESTIMATE + GAP < window.innerHeight;
  // top is relative to the clipping container (which starts at HEADER_HEIGHT)
  const vertical = showBelow
    ? { top: rect.bottom + GAP - HEADER_HEIGHT }
    : { bottom: window.innerHeight - rect.top + GAP };
  return { position: "absolute" as const, left, width: POPOVER_WIDTH, ...vertical };
}

export default function SelectionPopover({
  selection,
  language,
  onClose,
  onExpand,
}: {
  selection: TextSelection | null;
  language: Language;
  onClose: () => void;
  onExpand: () => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [liveRect, setLiveRect] = useState<DOMRect | null>(null);
  const [minimalResponse, setMinimalResponse] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch minimal response when selection changes
  useEffect(() => {
    if (!selection) {
      setMinimalResponse(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setMinimalResponse(null);
    fetch("/api/minimal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        selectedText: selection.selectedText,
        surroundingContext: selection.context,
        language,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setMinimalResponse(data.response ?? null);
      })
      .catch(() => {
        if (!cancelled) setMinimalResponse(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [selection, language]);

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
            <Badge variant="secondary" className="self-start text-xs uppercase tracking-wide">
              {label}
            </Badge>
            <p className="font-sans text-sm text-gray-700 leading-relaxed">
              {loading ? "…" : (minimalResponse ?? "")}
            </p>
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
