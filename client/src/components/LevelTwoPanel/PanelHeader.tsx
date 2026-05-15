import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { Language } from "../../types";
import type { ClassifyApiResponse } from "../../hooks/useClassification";
import CategoryDropdown from "./CategoryDropdown";
import type { Mode } from "./shared";

const SWITCH_LABEL: Record<Mode, Record<Language, string>> = {
  comprehension: { it: "Esercitati", en: "Practice" },
  practice: { it: "Comprensione", en: "Comprehension" },
};

interface PanelHeaderProps {
  mode: Mode;
  language: Language;
  activeCategory: string;
  rankedCategories: ClassifyApiResponse["rankedCategories"];
  onCategoryChange: (cat: string) => void;
  onModeSwitch: () => void;
  onCloseOrBack: () => void;
}

export default function PanelHeader({
  mode,
  language,
  activeCategory,
  rankedCategories,
  onCategoryChange,
  onModeSwitch,
  onCloseOrBack,
}: PanelHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {mode === "practice" ? (
          <span className="font-sans text-xs text-gray-400">
            {language === "it" ? "Scegli un'attività per esercitarti:" : "Choose an activity to practice:"}
          </span>
        ) : (
          <>
            <span className="font-sans text-xs text-gray-400">
              {language === "it" ? "Esplora come:" : "Explore as:"}
            </span>
            <CategoryDropdown
              activeCategory={activeCategory}
              rankedCategories={rankedCategories}
              language={language}
              onChange={onCategoryChange}
            />
          </>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-muted"
          onClick={onModeSwitch}
        >
          {SWITCH_LABEL[mode][language]}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0 text-gray-400"
          onClick={onCloseOrBack}
        >
          <X size={14} />
        </Button>
      </div>
    </div>
  );
}
