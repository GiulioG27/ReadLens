import ReactMarkdown from "react-markdown";

export type Mode = "comprehension" | "practice";

// Bilingual labels kept for future EN support
export const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary: { it: "Vocabolario", en: "Vocabulary" },
  idiomatic_expression: { it: "Espressione idiomatica", en: "Idiomatic expression" },
  verbal_phrasal_form: { it: "Forma verbale/frasale", en: "Verbal/phrasal form" },
  cultural_reference: { it: "Riferimento culturale", en: "Cultural reference" },
  confusing_passage: { it: "Passaggio difficile", en: "Confusing passage" },
};

export function categoryLabel(cat: string) {
  return CATEGORY_LABELS[cat]?.it ?? cat;
}

export function ErrorText() {
  return <p className="font-sans text-sm text-red-500">Qualcosa è andato storto.</p>;
}

export function MarkdownText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-1 last:mb-0">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="list-disc list-inside mb-1 space-y-0.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-inside mb-1 space-y-0.5">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          code: ({ children }) => <code className="bg-gray-100 rounded px-1 text-xs">{children}</code>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
