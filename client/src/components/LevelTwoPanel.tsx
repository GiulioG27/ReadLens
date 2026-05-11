import { useEffect, useRef, useState } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";
import { useClassification } from "../hooks/useClassification";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary: { it: "Vocabolario", en: "Vocabulary" },
  idiomatic_expression: {
    it: "Espressione idiomatica",
    en: "Idiomatic expression",
  },
  verbal_phrasal_form: {
    it: "Forma verbale/frasale",
    en: "Verbal/phrasal form",
  },
  cultural_reference: { it: "Riferimento culturale", en: "Cultural reference" },
  confusing_passage: { it: "Passaggio difficile", en: "Confusing passage" },
};

function categoryLabel(cat: string, language: Language) {
  return CATEGORY_LABELS[cat]?.[language] ?? cat;
}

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
  const menuRef = useRef<HTMLDivElement>(null);
  const { result, loading } = useClassification(selection, language);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Initialise selectedCategory once result arrives
  useEffect(() => {
    if (result) setSelectedCategory(result.category);
  }, [result]);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) {
        onClose();
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [onClose]);

  const exploreLabel = language === "it" ? "Esplora come:" : "Explore as:";
  const activeCategory = selectedCategory ?? result?.category;

  return (
    <div
      ref={panelRef}
      className="w-full"
      onMouseDown={(e) => e.preventDefault()}
      onMouseUp={(e) => e.stopPropagation()}
    >
      <Card className="shadow-md p-0 overflow-visible">
        <CardContent className="p-4 flex flex-col gap-3">
          {loading && <p className="font-sans text-sm text-gray-400">…</p>}

          {result && activeCategory && (
            <>
              {/* Category selector */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-xs text-gray-400">
                    {exploreLabel}
                  </span>
                  <div ref={menuRef} className="relative">
                    <Badge
                      variant="secondary"
                      role="button"
                      tabIndex={0}
                      onClick={() => setMenuOpen((o) => !o)}
                      className="cursor-pointer select-none text-xs uppercase tracking-wide hover:bg-muted transition-colors"
                    >
                      {categoryLabel(activeCategory, language)} ▾
                    </Badge>
                    {menuOpen && (
                      <div className="absolute left-0 top-full mt-1 z-20 w-fit rounded-md border border-gray-200 bg-white shadow-md py-1">
                        {result.rankedCategories.map(({ category }) => (
                          <button
                            key={category}
                            onClick={() => {
                              setSelectedCategory(category);
                              setMenuOpen(false);
                            }}
                            className={`w-full text-left px-3 py-1.5 text-xs font-sans hover:bg-muted transition-colors ${
                              category === activeCategory
                                ? "font-semibold text-gray-900"
                                : "text-gray-600"
                            }`}
                          >
                            {categoryLabel(category, language)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 text-gray-400"
                  onClick={onClose}
                >
                  ✕
                </Button>
              </div>

              {/* Prompts */}
              <div className="flex flex-row flex-wrap gap-1.5">
                {result.prompts[activeCategory]?.["comprehension"]?.map(
                  (prompt) => (
                    <Badge
                      key={prompt.id}
                      variant="outline"
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                    >
                      {prompt.label}
                    </Badge>
                  ),
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
