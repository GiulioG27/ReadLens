// Mirrors backend/src/domain/classification.ts (ALL_CATEGORIES / PROMPTS_IT) — kept in sync
// manually so the panel can resolve suggested prompts without a network/LLM round trip when
// reopening an annotation whose category is already known.

type PromptsByCategory = Record<string, { id: string; label: string }[]>;

// The LLM only ever classifies into these 4 — "confusing_passage" is assigned deterministically
// for selections over the word-count threshold and is never one of the LLM's ranked options.
export const LLM_CATEGORIES = [
  "vocabulary",
  "idiomatic_expression",
  "verbal_phrasal_form",
  "cultural_reference",
] as const;

export const ALL_CATEGORIES = [...LLM_CATEGORIES, "confusing_passage"] as const;

export const PROMPTS_BY_CATEGORY: Record<"it", PromptsByCategory> = {
  it: {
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
  },
};
