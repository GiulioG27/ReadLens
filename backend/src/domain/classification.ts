import { z } from "zod";

export const CategorySchema = z.enum([
  "vocabulary",
  "idiomatic_expression",
  "verbal_phrasal_form",
  "cultural_reference",
  "confusing_passage",
]);

export type ClassificationCategory = z.infer<typeof CategorySchema>;

export const LLMCategorySchema = z.enum([
  "vocabulary",
  "idiomatic_expression",
  "verbal_phrasal_form",
  "cultural_reference",
]);

export type LLMCategory = z.infer<typeof LLMCategorySchema>;

export type SuggestedPrompt = {
  id: string;
  label: string;
};

export type PromptsByCategory = Record<
  ClassificationCategory,
  SuggestedPrompt[]
>;

//dovremmo embeddare in qualche modo i termini
const PROMPTS_IT: PromptsByCategory = {
  vocabulary: [
    { id: "meaning_in_context", label: "Significato nel contesto" },
    { id: "examples_elsewhere", label: "Esempi in altri contesti" },
    { id: "alternative_terms", label: "Termini alternativi" },
  ],
  idiomatic_expression: [
    { id: "meaning_in_context", label: "Significato nel contesto" },
    { id: "origin", label: "Origine" },
    { id: "examples_elsewhere", label: "Esempi in altri contesti" },
    { id: "similar_expressions", label: "Espressioni simili" },
  ],
  verbal_phrasal_form: [
    { id: "meaning_in_context", label: "Significato nel contesto" },
    { id: "grammar_explanation", label: "Spiegazione grammaticale" },
    { id: "examples_elsewhere", label: "Esempi in altri contesti" },
    { id: "alternatives", label: "Alternative" },
  ],
  cultural_reference: [
    { id: "relevance_in_text", label: "Rilevanza nel testo" },
    { id: "context", label: "Contesto" },
    { id: "go_deeper", label: "Approfondisci" },
  ],
  confusing_passage: [
    { id: "summary", label: "Riassunto" },
    { id: "detailed_explanation", label: "Spiegazione dettagliata" },
    { id: "rephrase_explanation", label: "Parafrasi" },
  ],
};

// EN prompts were used by the now-removed practice mode; kept for reference, unused otherwise.
// const PROMPTS_EN: PromptsByCategory = {
//   vocabulary: [
//     { id: "meaning_in_context", label: "Meaning in context" },
//     { id: "examples_elsewhere", label: "Examples in other contexts" },
//     { id: "alternative_terms", label: "Alternative terms" },
//   ],
//   idiomatic_expression: [
//     { id: "meaning_in_context", label: "Meaning in context" },
//     { id: "origin", label: "Origin" },
//     { id: "examples_elsewhere", label: "Examples in other contexts" },
//     { id: "similar_expressions", label: "Similar expressions" },
//   ],
//   verbal_phrasal_form: [
//     { id: "meaning_in_context", label: "Meaning in context" },
//     { id: "grammar_explanation", label: "Grammar explanation" },
//     { id: "examples_elsewhere", label: "Examples in other contexts" },
//     { id: "alternatives", label: "Alternatives" },
//   ],
//   cultural_reference: [
//     { id: "relevance_in_text", label: "Relevance in the text" },
//     { id: "context", label: "Context" },
//     { id: "go_deeper", label: "Go deeper" },
//   ],
//   confusing_passage: [
//     { id: "summary", label: "Summary" },
//     { id: "detailed_explanation", label: "Detailed explanation" },
//   ],
// };

export const PROMPTS_BY_CATEGORY: Record<"it", PromptsByCategory> = {
  it: PROMPTS_IT,
};
