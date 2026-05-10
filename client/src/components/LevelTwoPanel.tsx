import { useEffect, useRef } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

// TODO: implement Comprensione / Esercitati modes
export default function LevelTwoPanel({
  selection,
  language: _language,
  onClose,
}: {
  selection: TextSelection;
  language: Language;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [onClose]);

  return (
    <div ref={panelRef} className="w-full">
      <Card className="shadow-md p-0">
        <CardContent className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-serif text-sm text-gray-500 italic truncate">
              "{selection.selectedText}"
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0 text-gray-400"
              onClick={onClose}
            >
              ✕
            </Button>
          </div>
          <p className="font-sans text-sm text-gray-400 italic">
            [Panel content coming soon]
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
