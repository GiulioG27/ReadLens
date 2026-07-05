import ReactMarkdown from "react-markdown";
import { PenLine, Sparkles } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Bilingual labels kept for future EN support
export const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary: { it: "Vocabolario", en: "Vocabulary" },
  idiomatic_expression: { it: "Espressione idiomatica", en: "Idiomatic expression" },
  verbal_phrasal_form: { it: "Forma verbale", en: "Verbal/phrasal form" },
  cultural_reference: { it: "Riferimento culturale", en: "Cultural reference" },
  confusing_passage: { it: "Passaggio difficile", en: "Confusing passage" },
};

export function categoryLabel(cat: string) {
  return CATEGORY_LABELS[cat]?.it ?? cat;
}

export function ErrorText() {
  return <p className="font-sans text-sm text-red-500">Qualcosa è andato storto.</p>;
}

// Shared trigger for opening the free-question composer — dashed border and
// a pen icon set it apart visually from the solid suggested-prompt badges,
// across every panel mode.
export function FreeQuestionButton({
  onClick,
  label = "Ho un'altra domanda…",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-full border border-dashed border-gray-300 px-2.5 py-1 text-xs text-gray-500 hover:border-gray-400 hover:text-gray-700 transition-colors"
    >
      <PenLine size={13} className="shrink-0" />
      <span>{label}</span>
    </button>
  );
}

// Sits bottom-left, level with the regenerate button, so the AI disclosure
// stays anchored to the answer's action row across every panel mode.
export function AiBadge() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="flex items-center gap-1 cursor-default shrink-0" />}
      >
        <Sparkles size={13} className="text-violet-400 shrink-0" />
        <span className="font-sans text-[11px] text-violet-400 select-none">AI</span>
      </TooltipTrigger>
      <TooltipContent>Risposta generata da AI</TooltipContent>
    </Tooltip>
  );
}

// Inline-only markdown for badge labels — badges default to a <span> root,
// so a block-level <p> (as MarkdownText renders) would be invalid nesting.
// Rendered as a <span> rather than a Fragment so the whole label stays one
// flex item inside the badge — a Fragment would let each text/strong/em
// segment become its own anonymous flex item, picking up the badge's gap-1
// spacing between them and breaking the label's natural text flow.
// Only strong/em are mapped since that's all the follow-up prompt formatting
// instructions ask the model to produce.
export function InlineMarkdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      components={{
        p: ({ children }) => <span>{children}</span>,
        strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
        em: ({ children }) => <em className="italic">{children}</em>,
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

export function MarkdownText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className} data-copyable-text>
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-1 last:mb-0">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="list-disc list-outside pl-4 mb-1 space-y-0.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-outside pl-4 mb-1 space-y-0.5">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          code: ({ children }) => <code className="bg-gray-100 rounded px-1 text-xs">{children}</code>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
