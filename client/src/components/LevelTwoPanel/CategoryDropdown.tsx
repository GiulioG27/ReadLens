import { useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useClickOutside } from "../../hooks/useClickOutside";
import { onActivationKey } from "../../lib/a11y";
import { categoryLabel } from "./shared";
import type { ClassifyApiResponse } from "../../hooks/useClassification";

interface CategoryDropdownProps {
  activeCategory: string;
  rankedCategories: ClassifyApiResponse["rankedCategories"];
  onChange: (cat: string) => void;
}

export default function CategoryDropdown({
  activeCategory,
  rankedCategories,
  onChange,
}: CategoryDropdownProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isConfusingPassage = activeCategory === "confusing_passage";

  useClickOutside(menuRef, () => setOpen(false), { enabled: open });

  const activeScore =
    rankedCategories.find((r) => r.category === activeCategory)?.score ?? 1;
  const showWarning = !isConfusingPassage && activeScore < 0.3;

  const toggle = () => {
    if (!isConfusingPassage) setOpen((o) => !o);
  };

  return (
    <div ref={menuRef} className="relative">
      <div className="flex items-center gap-1">
        <Badge
          data-tour="category-dropdown"
          variant="secondary"
          role={isConfusingPassage ? undefined : "button"}
          tabIndex={isConfusingPassage ? undefined : 0}
          onClick={toggle}
          onKeyDown={isConfusingPassage ? undefined : onActivationKey(toggle)}
          className={`select-none text-xs tracking-wide transition-colors w-[10rem] ${
            isConfusingPassage
              ? "cursor-default"
              : "cursor-pointer hover:bg-gray-300"
          }`}
        >
          {categoryLabel(activeCategory)}
          {!isConfusingPassage && " ▾"}
        </Badge>
        {showWarning && (
          <Tooltip>
            <TooltipTrigger
              render={<span className="flex items-center cursor-default" />}
            >
              <AlertTriangle size={12} className="text-yellow-500" />
            </TooltipTrigger>
            <TooltipContent side="right" className="text-yellow-600 bg-white border-yellow-300">
              La categoria selezionata potrebbe non essere pertinente
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {open && (
        <div className="absolute left-0 top-full mt-1 z-20 w-fit rounded-md border border-gray-200 bg-white shadow-md py-1">
          {rankedCategories.map(({ category }) => (
            <button
              key={category}
              onClick={() => {
                onChange(category);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs font-sans hover:bg-muted transition-colors ${
                category === activeCategory
                  ? "font-semibold text-gray-900"
                  : "text-gray-600"
              }`}
            >
              {categoryLabel(category)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
