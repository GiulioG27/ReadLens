import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Sparkles, X } from "lucide-react";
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
      <div className="flex items-center gap-1">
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
        <Tooltip>
          <TooltipTrigger
            render={<span className="flex items-center gap-1 cursor-default" />}
          >
            <Sparkles size={13} className="text-violet-400 shrink-0" />
            <span className="font-sans text-[11px] text-violet-400 select-none">
              AI
            </span>
          </TooltipTrigger>
          <TooltipContent>Risposte generate da AI</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                className="h-6 w-6 shrink-0 text-gray-400 inline-flex items-center justify-center rounded-md hover:bg-accent hover:text-accent-foreground"
                onClick={onCloseOrBack}
                aria-label="Chiudi"
              />
            }
          >
            <X size={14} />
          </TooltipTrigger>
          <TooltipContent>Chiudi</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
