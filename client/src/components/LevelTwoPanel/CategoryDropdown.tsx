import { useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

  const activeScore = rankedCategories.find((r) => r.category === activeCategory)?.score ?? 1;
  const showWarning = !isConfusingPassage && activeScore < 0.3;

  const toggle = () => {
    if (!isConfusingPassage) setOpen((o) => !o);
  };

  return (
    <div ref={menuRef} className="relative">
      <div className="flex items-center gap-1">
        <Badge
          variant="secondary"
          role={isConfusingPassage ? undefined : "button"}
          tabIndex={isConfusingPassage ? undefined : 0}
          onClick={toggle}
          onKeyDown={isConfusingPassage ? undefined : onActivationKey(toggle)}
          className={`select-none text-xs uppercase tracking-wide transition-colors w-[14rem] ${
            isConfusingPassage ? "cursor-default" : "cursor-pointer hover:bg-muted"
          }`}
        >
          {categoryLabel(activeCategory)}{!isConfusingPassage && " ▾"}
        </Badge>
        {showWarning && (
          <span className="relative group flex items-center">
            <AlertCircle size={12} className="text-red-500 cursor-default" />
            <span className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 z-30 w-48 rounded bg-gray-800 px-2 py-1 text-xs text-white invisible group-hover:visible whitespace-normal pointer-events-none">
              La categoria selezionata potrebbe non essere molto pertinente
            </span>
          </span>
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
                category === activeCategory ? "font-semibold text-gray-900" : "text-gray-600"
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
