import { Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { onActivationKey } from "../../lib/a11y";
import { InlineMarkdown } from "./shared";

// Violet border marks these as LLM-suggested follow-ups, distinct from the
// plain outline look of the fixed default prompts (see PromptBadge in
// PromptHistoryRow) — reused wherever follow-up suggestions are rendered so
// the two kinds of prompt stay visually distinguishable.
export function FollowupBadge({
  label,
  active,
  dismissible,
  onSelect,
  onDismiss,
}: {
  label: string;
  active: boolean;
  dismissible?: boolean;
  onSelect: () => void;
  onDismiss?: () => void;
}) {
  return (
    <Badge
      variant={active ? "default" : "outline"}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={onActivationKey(onSelect)}
      className={`cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal transition-colors flex items-center gap-1 ${active ? "" : "border-2 border-violet-300 bg-violet-50 hover:bg-violet-100 hover:text-muted-foreground"}`}
    >
      <Sparkles size={10} className={`shrink-0 ${active ? "opacity-70" : "text-violet-400"}`} />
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

interface PromptBadgeListProps {
  prompts: { id?: string; label: string; dismissible?: boolean }[];
  onSelect: (label: string) => void;
  activeLabel?: string | null;
  onDismiss?: (label: string) => void;
}

export default function PromptBadgeList({
  prompts,
  onSelect,
  activeLabel,
  onDismiss,
}: PromptBadgeListProps) {
  return (
    <div className="flex w-full flex-row flex-wrap gap-1.5">
      {prompts.map((p, i) => (
        <FollowupBadge
          key={p.id ?? `${i}-${p.label}`}
          label={p.label}
          active={p.label === activeLabel}
          dismissible={p.dismissible}
          onSelect={() => onSelect(p.label)}
          onDismiss={onDismiss ? () => onDismiss(p.label) : undefined}
        />
      ))}
    </div>
  );
}
