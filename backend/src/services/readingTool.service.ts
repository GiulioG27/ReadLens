import { z } from "zod";
import { llmClient } from "../llm/client";
import minimalResp_template_it from "../llm/prompts/minimalResponse_it";
import minimalResp_template_en from "../llm/prompts/minimalResponse_en";
import classifyResp_template_it from "../llm/prompts/classifyResponse_it";
import classifyResp_template_en from "../llm/prompts/classifyResponse_en";
import { CategorySchema, PROMPTS_BY_CATEGORY, type PromptsByCategory } from "../domain/classification";

type Language = "it" | "en";

type SelectionOptions = {
  selectedText: string;
  surroundingContext: string;
  language: Language;
};

const INSTRUCTIONS: Record<Language, string> = {
  it: minimalResp_template_it,
  en: minimalResp_template_en,
};

//da pensarci su
function estimateMaxTokens(selectedText: string): number {
  const words = selectedText.trim().split(/\s+/).length;
  const inputTokens = Math.ceil(words / 0.75);
  return Math.max(20, inputTokens * 2); // 2x l'input, minimo 20
}

const PROMPT_LABELS: Record<Language, { selected: string; context: string }> = {
  it: {
    selected: "Traduci solo questo",
    context: "Contesto (non tradurre)",
  },
  en: {
    selected: "Translate only this",
    context: "Context (do not translate)",
  },
};

function buildMinimalPrompt({
  selectedText,
  surroundingContext,
  language,
}: SelectionOptions): string {
  const { selected, context } = PROMPT_LABELS[language];
  return `${selected}: "${selectedText}"
${context}: "${surroundingContext}"`;
}
type MinimalResponseResult = {
  response: string;
};

// --- classify ---

const CLASSIFY_INSTRUCTIONS: Record<Language, string> = {
  it: classifyResp_template_it,
  en: classifyResp_template_en,
};

const CLASSIFY_PROMPT_LABELS: Record<Language, { selected: string; context: string }> = {
  it: { selected: "Classifica solo questo", context: "Contesto" },
  en: { selected: "Classify only this", context: "Context" },
};

function buildClassifyPrompt({
  selectedText,
  surroundingContext,
  language,
}: SelectionOptions): string {
  const { selected, context } = CLASSIFY_PROMPT_LABELS[language];
  return `${selected}: "${selectedText}"
${context}: "${surroundingContext}"`;
}

const ClassifyResponseSchema = z.object({
  category: CategorySchema,
  rankedCategories: z.array(
    z.object({
      category: CategorySchema,
      score: z.number(),
    }),
  ),
});

export type ClassifyResult = z.infer<typeof ClassifyResponseSchema> & {
  prompts: PromptsByCategory;
};

export const readingToolService = {
  async getMinimalResponse(
    minimalResponse: SelectionOptions,
  ): Promise<MinimalResponseResult> {
    const response = await llmClient.generateText({
      model: "gpt-4o-mini",
      instructions: INSTRUCTIONS[minimalResponse.language],
      prompt: buildMinimalPrompt(minimalResponse),
      temperature: 0.2,
      maxTokens: estimateMaxTokens(minimalResponse.selectedText),
    });

    return { response: response.text };
  },

  async classify(options: SelectionOptions): Promise<ClassifyResult> {
    const result = await llmClient.generateStructured({
      model: "gpt-4o-mini",
      systemPrompt: CLASSIFY_INSTRUCTIONS[options.language],
      userPrompt: buildClassifyPrompt(options),
      schema: ClassifyResponseSchema,
      schemaName: "classify_result",
      temperature: 0.1,
    });
    return { ...result, prompts: PROMPTS_BY_CATEGORY[options.language] };
  },
};
