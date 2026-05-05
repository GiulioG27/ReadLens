import { llmClient } from "../llm/client";
import minimalResp_template_it from "../llm/prompts/minimalResponse_it";
import minimalResp_template_en from "../llm/prompts/minimalResponse_en";

type Language = "it" | "en";

type MinimalResponseOptions = {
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
}: MinimalResponseOptions): string {
  const { selected, context } = PROMPT_LABELS[language];
  return `${selected}: "${selectedText}"
${context}: "${surroundingContext}"`;
}
type MinimalResponseResult = {
  response: string;
};

//tutta questa roba sopra può andare in un service

export const readingToolService = {
  async getMinimalResponse(
    minimalResponse: MinimalResponseOptions,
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
};
