import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { ClassifyApiResponse } from "../../hooks/useClassification";
import CategoryDropdown from "./CategoryDropdown";
import type { Mode } from "./shared";

interface PanelHeaderProps {
  mode: Mode;
  activeCategory: string;
  rankedCategories: ClassifyApiResponse["rankedCategories"];
  onCategoryChange: (cat: string) => void;
  onModeSwitch: () => void;
  onCloseOrBack: () => void;
}

export default function PanelHeader({
  mode,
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
            Scegli un&apos;attività per esercitarti:
          </span>
        ) : (
          <>
            <span className="font-sans text-xs text-gray-400">
              Esplora come:
            </span>
            <CategoryDropdown
              activeCategory={activeCategory}
              rankedCategories={rankedCategories}
              onChange={onCategoryChange}
            />
          </>
        )}
      </div>
      <div className="flex items-center gap-1">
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
