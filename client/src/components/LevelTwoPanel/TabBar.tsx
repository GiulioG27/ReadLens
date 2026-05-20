import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTabScroller } from "../../hooks/useTabScroller";

function truncatePrompt(text: string, max = 22) {
  return text.length > max ? text.slice(0, max) + "…" : text;
}

const tabClass = (active: boolean) =>
  `shrink-0 px-2.5 py-1 text-xs rounded-t-md border border-b-0 max-w-[120px] truncate transition-colors ${
    active
      ? "bg-background text-foreground border-border"
      : "bg-muted text-muted-foreground border-transparent hover:border-border hover:bg-muted/80"
  }`;

interface TabBarProps {
  tabs: { label: string; title?: string }[];
  currentLabel: string;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
}

export default function TabBar({ tabs, currentLabel, selectedIndex, onSelect }: TabBarProps) {
  const { containerRef, canScrollLeft, canScrollRight, updateScrollState, scrollTabs } =
    useTabScroller(tabs.length);

  return (
    <div className="flex items-center gap-1 pb-0.5">
      <button
        onClick={() => scrollTabs("left")}
        className={`shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors ${canScrollLeft ? "" : "invisible"}`}
      >
        <ChevronLeft className="h-3 w-3" />
      </button>
      <div
        ref={containerRef}
        onScroll={updateScrollState}
        className="flex gap-1 overflow-x-scroll flex-1 [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: "none" }}
      >
        {tabs.map((tab, i) => (
          <button
            key={i}
            onClick={() => onSelect(i)}
            title={tab.title ?? tab.label}
            className={tabClass(selectedIndex === i)}
          >
            {truncatePrompt(tab.label)}
          </button>
        ))}
        {currentLabel && (
          <button
            onClick={() => onSelect(null)}
            title={currentLabel}
            className={tabClass(selectedIndex === null)}
          >
            {truncatePrompt(currentLabel)}
          </button>
        )}
      </div>
      <button
        onClick={() => scrollTabs("right")}
        className={`shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors ${canScrollRight ? "" : "invisible"}`}
      >
        <ChevronRight className="h-3 w-3" />
      </button>
    </div>
  );
}
