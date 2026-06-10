import { z } from "zod";
import { randomUUID } from "crypto";
import { llmClient } from "../llm/client";
import { conversationRepository } from "../repositories/conversationRepository";
import { annotationRepository } from "../repositories/annotationRepository";
import minimalResp_template from "../llm/prompts/minimalResponse";
import classifyResp_template_it from "../llm/prompts/classifyResponse_it";
import classifyResp_template_en from "../llm/prompts/classifyResponse_en";
import respondResp_template_it from "../llm/prompts/respond_it";
import respondResp_template_en from "../llm/prompts/respond_en";
// practice mode deferred — prompts archived in backend/src/_future/practice/
// import exercise_template from "../llm/prompts/exercise";
// import practicePrompts_template from "../llm/prompts/practicePrompts";
// import feedback_template_it from "../llm/prompts/feedback_it";
// import feedback_template_en from "../llm/prompts/feedback_en";
import { LLMCategorySchema, PROMPTS_BY_CATEGORY, type ClassificationCategory, type PromptsByCategory } from "../domain/classification";
import type { Language, SelectionOptions } from "../domain/types";

const MinimalResponseSchema = z.object({
  it: z.string(),
  en: z.string(),
});
type MinimalResponseResult = z.infer<typeof MinimalResponseSchema>;

function buildMinimalPrompt({
  selectedText,
  surroundingContext,
}: Pick<SelectionOptions, "selectedText" | "surroundingContext">): string {
  return `Selected text: "${selectedText}"
Context (do not translate): "${surroundingContext}"`;
}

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

const CONFUSING_PASSAGE_WORD_THRESHOLD = 8;

const ClassifyResponseSchema = z.object({
  category: LLMCategorySchema,
  rankedCategories: z.array(
    z.object({
      category: LLMCategorySchema,
      score: z.number(),
    }),
  ),
});

export type ClassifyResult = {
  category: ClassificationCategory;
  rankedCategories: Array<{ category: ClassificationCategory; score: number }>;
  prompts: Record<"it" | "en", PromptsByCategory>;
};

// --- respond ---

export type RespondOptions = {
  selectedText: string;
  surroundingContext: string;
  category: ClassificationCategory;
  prompt: string;
  conversationId?: string;
  annotationId?: string;
  language: Language;
};

export type RespondResult = {
  conversationId: string;
  text: string;
  followUpPrompts: { it: string[]; en: string[] };
};

const RESPOND_INSTRUCTIONS: Record<Language, string> = {
  it: respondResp_template_it,
  en: respondResp_template_en,
};

const RESPOND_LABELS: Record<Language, { selected: string; context: string; category: string; question: string }> = {
  it: { selected: "Testo selezionato", context: "Contesto circostante", category: "Categoria", question: "Domanda" },
  en: { selected: "Selected text", context: "Surrounding context", category: "Category", question: "Question" },
};

const RespondResponseSchema = z.object({
  text: z.string(),
  followUpPrompts: z.object({
    it: z.array(z.string()).min(2).max(3),
    en: z.array(z.string()).min(2).max(3),
  }),
});

function buildRespondMessage(options: RespondOptions, isFirst: boolean): string {
  const { selected, context, category, question } = RESPOND_LABELS[options.language];
  if (isFirst) {
    return `${selected}: "${options.selectedText}"
${context}: "${options.surroundingContext}"
${category}: ${options.category}

${question}: ${options.prompt}`;
  }
  return `${question}: ${options.prompt}`;
}

// export type ExerciseOptions = {
//   selectedText: string;
//   surroundingContext: string;
//   category: ClassificationCategory;
//   prompt: string;
//   language: Language;
// };
//
// export type ExerciseResult = {
//   incipit: string;
//   conversationId: string;
// };
//
// export type PracticePromptsOptions = {
//   selectedText: string;
//   surroundingContext: string;
//   category: ClassificationCategory;
//   excludePrompts?: string[];
// };
//
// export type PracticePromptsResult = {
//   prompts: {
//     it: { label: string }[];
//     en: { label: string }[];
//   };
// };
//
// const promptList = z.array(z.object({ label: z.string() })).length(3);
// const PracticePromptsResponseSchema = z.object({
//   prompts: z.object({ it: promptList, en: promptList }),
// });
//
// export type FeedbackOptions = {
//   conversationId: string;
//   userAnswer: string;
//   language: Language;
// };
//
// export type FeedbackResult = {
//   feedback: string;
// };
//
// const FeedbackResponseSchema = z.object({ feedback: z.string() });
//
// const FEEDBACK_INSTRUCTIONS: Record<Language, string> = {
//   it: feedback_template_it,
//   en: feedback_template_en,
// };
//
// function buildPracticePromptsPrompt(options: PracticePromptsOptions): string {
//   let prompt = `Selected text: "${options.selectedText}"\nContext: "${options.surroundingContext}"\nCategory: ${options.category}`;
//   if (options.excludePrompts?.length) {
//     prompt += `\nAlready used (avoid semantically similar activities): ${options.excludePrompts.map((p) => `"${p}"`).join(", ")}`;
//   }
//   return prompt;
// }
//
// // NOTE: language is accepted but not used — the system prompt enforces English output
// function buildExercisePrompt(options: ExerciseOptions): string {
//   return `Selected text: "${options.selectedText}"
// Context: "${options.surroundingContext}"
// Category: ${options.category}
// Practice prompt: "${options.prompt}"`;
// }

export const readingToolService = {
  async getMinimalResponse(
    input: Pick<SelectionOptions, "selectedText" | "surroundingContext"> & {
      userId: string;
      documentId: string;
      startOffset: number;
      endOffset: number;
    },
  ): Promise<MinimalResponseResult & { annotationId: string }> {
    const minimalResponse = await llmClient.generateStructured({
      model: "gpt-4o-mini",
      systemPrompt: minimalResp_template,
      userPrompt: buildMinimalPrompt(input),
      schema: MinimalResponseSchema,
      schemaName: "minimal_response",
      temperature: 0.2,
    });

    const annotation = await annotationRepository.create({
      userId: input.userId,
      documentId: input.documentId,
      selection: input.selectedText,
      startOffset: input.startOffset,
      endOffset: input.endOffset,
      minimalResponse,
    });

    return { ...minimalResponse, annotationId: annotation.id };
  },

  async classify(options: SelectionOptions): Promise<ClassifyResult> {
    const wordCount = options.selectedText.trim().split(/\s+/).length;
    if (wordCount >= CONFUSING_PASSAGE_WORD_THRESHOLD) {
      return {
        category: "confusing_passage",
        rankedCategories: [
          { category: "confusing_passage", score: 1 },
          { category: "vocabulary", score: 0 },
          { category: "idiomatic_expression", score: 0 },
          { category: "verbal_phrasal_form", score: 0 },
          { category: "cultural_reference", score: 0 },
        ],
        prompts: PROMPTS_BY_CATEGORY,
      };
    }
    const result = await llmClient.generateStructured({
      model: "gpt-4o-mini",
      systemPrompt: CLASSIFY_INSTRUCTIONS[options.language],
      userPrompt: buildClassifyPrompt(options),
      schema: ClassifyResponseSchema,
      schemaName: "classify_result",
      temperature: 0.1,
    });
    return { ...result, prompts: PROMPTS_BY_CATEGORY };
  },

  async respond(options: RespondOptions): Promise<RespondResult> {
    const conversationId = options.conversationId ?? randomUUID();
    const history = await conversationRepository.getHistory(conversationId);
    const isFirstMessage = history.length === 0;

    const userMessage = buildRespondMessage(options, isFirstMessage);

    const result = await llmClient.generateStructured({
      model: "gpt-4o-mini",
      systemPrompt: RESPOND_INSTRUCTIONS[options.language],
      userPrompt: userMessage,
      history,
      schema: RespondResponseSchema,
      schemaName: "respond_result",
      temperature: 0.5,
    });

    await conversationRepository.appendMessages(conversationId, [
      { role: "user", content: userMessage },
      { role: "assistant", content: result.text },
    ]);

    if (options.annotationId) {
      await annotationRepository.createInteraction({
        annotationId: options.annotationId,
        mode: "comprehension",
        prompt: options.prompt,
        response: result.text,
        category: options.category,
        followUpPromptsIt: result.followUpPrompts.it,
        followUpPromptsEn: result.followUpPrompts.en,
      });
    }

    return { conversationId, ...result };
  },

  // async practicePrompts(options: PracticePromptsOptions): Promise<PracticePromptsResult> {
  //   return llmClient.generateStructured({
  //     model: "gpt-4o-mini",
  //     systemPrompt: practicePrompts_template,
  //     userPrompt: buildPracticePromptsPrompt(options),
  //     schema: PracticePromptsResponseSchema,
  //     schemaName: "practice_prompts_result",
  //     temperature: 0.6,
  //   });
  // },
  //
  // async exercise(options: ExerciseOptions): Promise<ExerciseResult> {
  //   const conversationId = randomUUID();
  //   const userMessage = buildExercisePrompt(options);
  //   const response = await llmClient.generateText({
  //     model: "gpt-4o-mini",
  //     instructions: exercise_template,
  //     prompt: userMessage,
  //     temperature: 0.6,
  //   });
  //   await conversationRepository.appendMessages(conversationId, [
  //     { role: "user", content: userMessage },
  //     { role: "assistant", content: response.text },
  //   ]);
  //   return { incipit: response.text, conversationId };
  // },
  //
  // async feedback(options: FeedbackOptions): Promise<FeedbackResult> {
  //   const history = await conversationRepository.getHistory(options.conversationId);
  //   if (history.length === 0) {
  //     const err = Object.assign(new Error("Exercise session not found"), { status: 404 });
  //     throw err;
  //   }
  //   const userPrompt = `Student's answer: "${options.userAnswer}"`;
  //   const result = await llmClient.generateStructured({
  //     model: "gpt-4o-mini",
  //     systemPrompt: FEEDBACK_INSTRUCTIONS[options.language],
  //     userPrompt,
  //     history,
  //     schema: FeedbackResponseSchema,
  //     schemaName: "feedback_result",
  //     temperature: 0.4,
  //   });
  //   await conversationRepository.appendMessages(options.conversationId, [
  //     { role: "user", content: userPrompt },
  //     { role: "assistant", content: result.feedback },
  //   ]);
  //   return result;
  // },
};
