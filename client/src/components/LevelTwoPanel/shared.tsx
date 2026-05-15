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
