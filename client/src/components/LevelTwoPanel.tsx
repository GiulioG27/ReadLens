import { useEffect, useRef } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";
import { useClassification } from "../hooks/useClassification";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary:           { it: "Vocabolario",            en: "Vocabulary" },
  idiomatic_expression: { it: "Espressione idiomatica", en: "Idiomatic expression" },
  verbal_phrasal_form:  { it: "Forma verbale/frasale",  en: "Verbal/phrasal form" },
  cultural_reference:   { it: "Riferimento culturale",  en: "Cultural reference" },
  confusing_passage:    { it: "Passaggio difficile",    en: "Confusing passage" },
};

export default function LevelTwoPanel({
  selection,
  language,
  onClose,
}: {
  selection: TextSelection;
  language: Language;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { result, loading } = useClassification(selection, language);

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
          {loading && (
            <p className="font-sans text-sm text-gray-400">…</p>
          )}
          {result && (
            <>
              <Badge variant="secondary" className="self-start text-xs uppercase tracking-wide">
                {CATEGORY_LABELS[result.category]?.[language] ?? result.category}
              </Badge>
              <div className="flex flex-row flex-wrap gap-1.5">
                {result.prompts[result.category]?.["comprehension"]?.map((prompt) => (
                  <Badge
                    key={prompt.id}
                    variant="outline"
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                  >
                    {prompt.label}
                  </Badge>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
