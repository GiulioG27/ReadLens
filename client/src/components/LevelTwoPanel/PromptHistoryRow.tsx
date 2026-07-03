import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { onActivationKey } from "../../lib/a11y";
import { InlineMarkdown } from "./shared";

export type HistoryLayout = "wrap-cap" | "scroll";

const DEFAULT_CAP = 4;

export function PromptBadge({
  label,
  active,
  dismissible,
  onSelect,
  onDismiss,
  className = "",
}: {
  label: string;
  active: boolean;
  dismissible?: boolean;
  onSelect: () => void;
  onDismiss?: () => void;
  className?: string;
}) {
  return (
    <Badge
      variant={active ? "default" : "outline"}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={onActivationKey(onSelect)}
      className={`cursor-pointer h-auto py-1 px-2.5 text-xs transition-colors flex items-center gap-1 !rounded-md ${active ? "" : "bg-slate-50 hover:bg-slate-100 hover:text-muted-foreground"} ${className}`}
    >
      <InlineMarkdown text={label} />
      {dismissible && onDismiss && (
        <span
          role="button"
          tabIndex={0}
          aria-label="Rimuovi domanda"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            onActivationKey(onDismiss)(e);
          }}
          className="shrink-0 opacity-60 hover:opacity-100"
        >
          <X size={11} />
        </span>
      )}
    </Badge>
  );
}

interface PromptHistoryRowProps {
  defaults: { id?: string; label: string }[];
  history: string[];
  activeLabel?: string | null;
  onSelect: (label: string) => void;
  onDismiss: (label: string) => void;
  layout: HistoryLayout;
  cap?: number;
}

export default function PromptHistoryRow({
  defaults,
  history,
  activeLabel,
  onSelect,
  onDismiss,
  layout,
  cap = DEFAULT_CAP,
}: PromptHistoryRowProps) {
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const badgeElsRef = useRef(new Map<string, HTMLDivElement>());
  const [canScrollBefore, setCanScrollBefore] = useState(false);
  const [canScrollAfter, setCanScrollAfter] = useState(false);

  const registerBadgeRef = (label: string) => (el: HTMLDivElement | null) => {
    if (el) badgeElsRef.current.set(label, el);
    else badgeElsRef.current.delete(label);
  };

  const updateScrollAffordance = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollBefore(el.scrollLeft > 2);
    setCanScrollAfter(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  // Re-check after content changes (new badges pushed in) — scrollWidth
  // only settles once the new layout has painted.
  useEffect(() => {
    updateScrollAffordance();
  }, [defaults.length, history.length]);

  // The active badge can end up scrolled out of view (after the user
  // scrolled around, or on reopening a note) with nothing on screen
  // indicating which prompt the visible answer actually belongs to —
  // bring it back into view whenever it changes.
  useEffect(() => {
    if (layout === "wrap-cap" || !activeLabel) return;
    badgeElsRef.current
      .get(activeLabel)
      ?.scrollIntoView({
        behavior: "smooth",
        inline: "nearest",
        block: "nearest",
      });
  }, [activeLabel, layout]);

  const scrollByStep = (direction: 1 | -1) => {
    scrollRef.current?.scrollBy({ left: direction * 160, behavior: "smooth" });
  };

  if (layout === "scroll") {
    return (
      <div className="relative w-full min-w-0 max-w-full">
        <div
          ref={scrollRef}
          onScroll={updateScrollAffordance}
          className={`flex w-full min-w-0 max-w-full flex-row flex-nowrap items-center gap-1.5 overflow-x-auto [scroll-padding-inline:1.5rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${canScrollBefore ? "pl-6" : "pl-0"} ${canScrollAfter ? "pr-6" : "pr-0"}`}
        >
          {defaults.map((p) => (
            <div
              key={p.id ?? p.label}
              ref={registerBadgeRef(p.label)}
              className="shrink-0"
            >
              <PromptBadge
                label={p.label}
                active={p.label === activeLabel}
                onSelect={() => onSelect(p.label)}
                className="whitespace-nowrap shrink-0"
              />
            </div>
          ))}
          {history.map((label) => (
            <div key={label} ref={registerBadgeRef(label)} className="shrink-0">
              <PromptBadge
                label={label}
                active={label === activeLabel}
                dismissible
                onSelect={() => onSelect(label)}
                onDismiss={() => onDismiss(label)}
                className="whitespace-nowrap shrink-0"
              />
            </div>
          ))}
        </div>

        {canScrollBefore && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent" />
            <button
              type="button"
              aria-label="Scorri a sinistra"
              onClick={() => scrollByStep(-1)}
              className="absolute inset-y-0 left-0 flex items-center justify-center w-6 rounded-full bg-white shadow border border-gray-200 text-gray-500 hover:text-gray-700 transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
          </>
        )}
        {canScrollAfter && (
          <>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent" />
            <button
              type="button"
              aria-label="Scorri a destra"
              onClick={() => scrollByStep(1)}
              className="absolute inset-y-0 right-0 flex items-center justify-center w-6 rounded-full bg-white shadow border border-gray-200 text-gray-500 hover:text-gray-700 transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </>
        )}
      </div>
    );
  }

  // wrap-cap: total visible badges (defaults + history) capped at `cap`.
  // Defaults are the first to collapse behind "+N altre" since they're
  // generic to the category rather than specific to this conversation;
  // only once they're all hidden do the oldest history entries start
  // collapsing too, so the most recently asked questions stay on screen.
  type CombinedItem =
    | { kind: "default"; id?: string; label: string }
    | { kind: "history"; label: string };
  const combined: CombinedItem[] = [
    ...defaults.map((p) => ({
      kind: "default" as const,
      id: p.id,
      label: p.label,
    })),
    ...history.map((label) => ({ kind: "history" as const, label })),
  ];
  const hiddenCount = Math.max(0, combined.length - cap);
  let visible: CombinedItem[];
  if (expanded || hiddenCount === 0) {
    visible = combined;
  } else {
    const recent = combined.slice(-cap);
    const activeItem = activeLabel
      ? combined.find((item) => item.label === activeLabel)
      : undefined;
    if (activeItem && !recent.includes(activeItem)) {
      // The active prompt got collapsed out of view — keep it visible by
      // dropping the oldest of the otherwise-shown recent ones, instead of
      // hiding the very prompt whose answer is on screen.
      const keepLabels = new Set([
        activeItem.label,
        ...recent.slice(1).map((item) => item.label),
      ]);
      visible = combined.filter((item) => keepLabels.has(item.label));
    } else {
      visible = recent;
    }
  }

  return (
    <div className="flex w-full flex-row flex-wrap gap-1.5">
      {hiddenCount > 0 && !expanded && (
        <Badge
          variant="outline"
          role="button"
          tabIndex={0}
          onClick={() => setExpanded(true)}
          onKeyDown={onActivationKey(() => setExpanded(true))}
          className="cursor-pointer h-auto py-1 px-2.5 text-xs border-dashed text-gray-400 hover:text-gray-600 transition-colors"
        >
          +{hiddenCount} altre
        </Badge>
      )}
      {visible.map((item) =>
        item.kind === "default" ? (
          <PromptBadge
            key={item.id ?? item.label}
            label={item.label}
            active={item.label === activeLabel}
            onSelect={() => onSelect(item.label)}
            className="whitespace-normal"
          />
        ) : (
          <PromptBadge
            key={item.label}
            label={item.label}
            active={item.label === activeLabel}
            dismissible
            onSelect={() => onSelect(item.label)}
            onDismiss={() => onDismiss(item.label)}
            className="whitespace-normal"
          />
        ),
      )}
      {hiddenCount > 0 && expanded && (
        <Badge
          variant="outline"
          role="button"
          tabIndex={0}
          onClick={() => setExpanded(false)}
          onKeyDown={onActivationKey(() => setExpanded(false))}
          className="cursor-pointer h-auto py-1 px-2.5 text-xs border-dashed text-gray-400 hover:text-gray-600 transition-colors"
        >
          mostra meno
        </Badge>
      )}
    </div>
  );
}
