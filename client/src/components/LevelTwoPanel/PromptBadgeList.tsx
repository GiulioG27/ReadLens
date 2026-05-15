import { Badge } from "@/components/ui/badge";
import { onActivationKey } from "../../lib/a11y";

interface PromptBadgeListProps {
  prompts: { id?: string; label: string }[];
  onSelect: (label: string) => void;
}

export default function PromptBadgeList({ prompts, onSelect }: PromptBadgeListProps) {
  return (
    <div className="flex flex-row flex-wrap gap-1.5">
      {prompts.map((p, i) => (
        <Badge
          key={p.id ?? `${i}-${p.label}`}
          variant="outline"
          role="button"
          tabIndex={0}
          onClick={() => onSelect(p.label)}
          onKeyDown={onActivationKey(() => onSelect(p.label))}
          className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
        >
          {p.label}
        </Badge>
      ))}
    </div>
  );
}
