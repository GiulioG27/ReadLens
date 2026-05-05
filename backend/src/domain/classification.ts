import { z } from "zod";

export const CategorySchema = z.enum([
  "vocabulary",
  "idiomatic_expression",
  "verbal_phrasal_form",
  "cultural_reference",
  "confusing_passage",
]);

export type ClassificationCategory = z.infer<typeof CategorySchema>;

export const InteractionModeSchema = z.enum(["comprehension", "practice"]);
export type InteractionMode = z.infer<typeof InteractionModeSchema>;

export type SuggestedPrompt = {
  id: string;
  label: string;
};

export type PromptsByCategory = Record<
  ClassificationCategory,
  Record<InteractionMode, SuggestedPrompt[]>
>;

//dovremmo embeddare in qualche modo i termini
const PROMPTS_IT: PromptsByCategory = {
  vocabulary: {
    comprehension: [
      { id: "meaning_in_context", label: "Significato nel contesto" },
      { id: "examples_elsewhere", label: "Esempi in altri contesti" },
      { id: "alternative_terms", label: "Termini alternativi" },
    ],
    practice: [
      { id: "write_sentence", label: "Scrivi una frase con [termine]" },
      {
        id: "describe_situation",
        label: "Descrivi una situazione in cui useresti [termine]",
      },
      {
        id: "tell_about_time",
        label: "Racconta di una volta in cui ti sei sentito [termine]",
      },
    ],
  },
  idiomatic_expression: {
    comprehension: [
      { id: "meaning_in_context", label: "Significato nel contesto" },
      { id: "origin", label: "Origine" },
      { id: "examples_elsewhere", label: "Esempi in altri contesti" },
      { id: "similar_expressions", label: "Espressioni simili" },
    ],
    practice: [
      { id: "use_in_sentence", label: "Usa questa espressione in una frase" },
      {
        id: "describe_situation",
        label: "Descrivi una situazione in cui useresti questa espressione",
      },
      {
        id: "substitute_expression",
        label: "Sostituisci questa espressione con qualcosa di simile",
      },
    ],
  },
  verbal_phrasal_form: {
    comprehension: [
      { id: "meaning_in_context", label: "Significato nel contesto" },
      { id: "grammar_explanation", label: "Spiegazione grammaticale" },
      { id: "examples_elsewhere", label: "Esempi in altri contesti" },
      { id: "alternatives", label: "Alternative" },
    ],
    practice: [
      {
        id: "use_form_in_sentence",
        label: "Usa questa forma in una frase diversa",
      },
      {
        id: "express_with_alternative",
        label: "Esprimi lo stesso concetto con un'alternativa",
      },
    ],
  },
  cultural_reference: {
    comprehension: [
      { id: "relevance_in_text", label: "Rilevanza nel testo" },
      { id: "context", label: "Contesto" },
      { id: "go_deeper", label: "Approfondisci" },
    ],
    practice: [
      {
        id: "ever_heard_of",
        label: "Avevi mai sentito parlare di [riferimento]?",
      },
      { id: "what_do_you_think", label: "Cosa pensi di [riferimento]?" },
      {
        id: "connect_to_known",
        label: "Collega [riferimento] a qualcosa che conosci",
      },
    ],
  },
  confusing_passage: {
    comprehension: [
      { id: "detailed_explanation", label: "Spiegazione dettagliata" },
      { id: "comprehension_questions", label: "Domande di comprensione" },
    ],
    practice: [
      {
        id: "rephrase_passage",
        label: "Riformula il passaggio con parole tue",
      },
      {
        id: "explain_passage",
        label: "Spiega cosa sta succedendo in questo passaggio",
      },
    ],
  },
};

const PROMPTS_EN: PromptsByCategory = {
  vocabulary: {
    comprehension: [
      { id: "meaning_in_context", label: "Meaning in context" },
      { id: "examples_elsewhere", label: "Examples in other contexts" },
      { id: "alternative_terms", label: "Alternative terms" },
    ],
    practice: [
      { id: "write_sentence", label: "Write a sentence with [term]" },
      {
        id: "describe_situation",
        label: "Describe a situation where you would use [term]",
      },
      { id: "tell_about_time", label: "Tell about a time you felt [term]" },
    ],
  },
  idiomatic_expression: {
    comprehension: [
      { id: "meaning_in_context", label: "Meaning in context" },
      { id: "origin", label: "Origin" },
      { id: "examples_elsewhere", label: "Examples in other contexts" },
      { id: "similar_expressions", label: "Similar expressions" },
    ],
    practice: [
      { id: "use_in_sentence", label: "Use this expression in a sentence" },
      {
        id: "describe_situation",
        label: "Describe a situation where you would use this expression",
      },
      {
        id: "substitute_expression",
        label: "Replace this expression with something similar",
      },
    ],
  },
  verbal_phrasal_form: {
    comprehension: [
      { id: "meaning_in_context", label: "Meaning in context" },
      { id: "grammar_explanation", label: "Grammar explanation" },
      { id: "examples_elsewhere", label: "Examples in other contexts" },
      { id: "alternatives", label: "Alternatives" },
    ],
    practice: [
      {
        id: "use_form_in_sentence",
        label: "Use this form in a different sentence",
      },
      {
        id: "express_with_alternative",
        label: "Express the same concept with an alternative",
      },
    ],
  },
  cultural_reference: {
    comprehension: [
      { id: "relevance_in_text", label: "Relevance in the text" },
      { id: "context", label: "Context" },
      { id: "go_deeper", label: "Go deeper" },
    ],
    practice: [
      { id: "ever_heard_of", label: "Have you ever heard of [reference]?" },
      { id: "what_do_you_think", label: "What do you think of [reference]?" },
      {
        id: "connect_to_known",
        label: "Connect [reference] to something you know",
      },
    ],
  },
  confusing_passage: {
    comprehension: [
      { id: "detailed_explanation", label: "Detailed explanation" },
      { id: "comprehension_questions", label: "Comprehension questions" },
    ],
    practice: [
      {
        id: "rephrase_passage",
        label: "Rephrase the passage in your own words",
      },
      {
        id: "explain_passage",
        label: "Explain what is happening in this passage",
      },
    ],
  },
};

export const PROMPTS_BY_CATEGORY: Record<"it" | "en", PromptsByCategory> = {
  it: PROMPTS_IT,
  en: PROMPTS_EN,
};
