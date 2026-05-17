import ReactMarkdown from "react-markdown";
import type { Language } from "../../types";

export type Mode = "comprehension" | "practice";

export const ERROR_MSG: Record<Language, string> = {
  it: "Qualcosa è andato storto.",
  en: "Something went wrong.",
};

export const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary: { it: "Vocabolario", en: "Vocabulary" },
  idiomatic_expression: { it: "Espressione idiomatica", en: "Idiomatic expression" },
  verbal_phrasal_form: { it: "Forma verbale/frasale", en: "Verbal/phrasal form" },
  cultural_reference: { it: "Riferimento culturale", en: "Cultural reference" },
  confusing_passage: { it: "Passaggio difficile", en: "Confusing passage" },
};

export function categoryLabel(cat: string, language: Language) {
  return CATEGORY_LABELS[cat]?.[language] ?? cat;
}

export function ErrorText({ language }: { language: Language }) {
  return <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>;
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
