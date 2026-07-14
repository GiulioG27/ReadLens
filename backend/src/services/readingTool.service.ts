import { z } from "zod";
import { randomUUID } from "crypto";
import { llmClient } from "../llm/client";
import { conversationRepository } from "../repositories/conversationRepository";
import { annotationRepository } from "../repositories/annotationRepository";
import { minimalPromptShort, minimalPromptLong } from "../llm/prompts/minimalResponse";
import classifyResp_template_it from "../llm/prompts/classifyResponse_it";
import respondResp_template_it from "../llm/prompts/respond_it";
import { getSystemPromptByLabel } from "../llm/prompts/prompts";
// practice mode deferred — prompts archived in backend/src/_future/practice/
// import exercise_template from "../llm/prompts/exercise";
// import practicePrompts_template from "../llm/prompts/practicePrompts";
// import feedback_template_it from "../llm/prompts/feedback_it";
// import feedback_template_en from "../llm/prompts/feedback_en";
import {
  LLMCategorySchema,
  PROMPTS_BY_CATEGORY,
  type ClassificationCategory,
  type PromptsByCategory,
} from "../domain/classification";
import type { SelectionOptions } from "../domain/types";

const MinimalResponseSchema = z.object({
  it: z.string(),
});
type MinimalResponseResult = z.infer<typeof MinimalResponseSchema>;

// A blank line embedded in the quoted selected text reads to the model as "end of the
// passage", causing it to stop translating right at the paragraph break. Replace it with
// an explicit marker instead so a multi-paragraph selection is translated in full.
function markParagraphBreaks(text: string): string {
  return text.replace(/\n{2,}/g, " ¶ ");
}

// Used for confusing_passage's rephrase prompt: splices the selection into the surrounding
// context with explicit boundary markers, so the model has one continuous passage with a
// clearly delimited span to rewrite, instead of two separate strings to reconcile itself.
function buildMarkedPassage(selectedText: string, surroundingContext: string): string {
  const idx = surroundingContext.indexOf(selectedText);
  if (idx === -1) return `«‹${selectedText}›»`;
  const before = surroundingContext.slice(0, idx);
  const after = surroundingContext.slice(idx + selectedText.length);
  return `${before}«‹${selectedText}›»${after}`;
}

function buildMinimalPrompt({
  selectedText,
  surroundingContext,
}: Pick<SelectionOptions, "selectedText" | "surroundingContext">): string {
  return `Selected text: "${markParagraphBreaks(selectedText)}"
Context (do not translate): "${markParagraphBreaks(surroundingContext)}"`;
}

// --- classify ---

function buildClassifyPrompt({
  selectedText,
  surroundingContext,
}: SelectionOptions): string {
  return `Classifica solo questo: "${selectedText}"
Contesto: "${surroundingContext}"`;
}

const CONFUSING_PASSAGE_WORD_THRESHOLD = 8;

// selectedText is capped at 1000 chars (see readingTool.controller.ts); the Italian
// translation plus JSON wrapping shouldn't need much more room than the source text itself.
const MINIMAL_RESPONSE_MAX_TOKENS = 600;

// Safety ceiling, not a real constraint — respond's text + follow-up prompts shouldn't normally
// approach this, but it caps latency on a pathological runaway generation.
const RESPOND_MAX_TOKENS = 1000;

const ClassifyResponseSchema = z.object({
  category: LLMCategorySchema,
  rankedCategories: z
    .array(
      z.object({
        category: LLMCategorySchema,
        score: z.number(),
      }),
    )
    .length(4),
});

export type ClassifyResult = {
  category: ClassificationCategory;
  rankedCategories: Array<{ category: ClassificationCategory; score: number }>;
  prompts: Record<"it", PromptsByCategory>;
};

export type ClassifyOptions = SelectionOptions & { annotationId?: string };

// --- respond ---

export type RespondOptions = {
  selectedText: string;
  surroundingContext: string;
  category: ClassificationCategory;
  prompt: string;
  conversationId?: string;
  annotationId?: string;
  interactionId?: string;
  previousAnswer?: string;
  userFeedback?: string;
};

export type RespondResult = {
  conversationId: string;
  interactionId: string | undefined;
  text: string;
  followUpPrompts: { it: string[] };
};

const RespondResponseSchema = z.object({
  text: z.string(),
  followUpPrompts: z.object({
    it: z.array(z.string()).min(2).max(3),
  }),
});

const RegenerateResponseSchema = z.object({ text: z.string() });

// The category system prompts instruct the model to always output followUpPrompts.
// This suffix overrides that instruction for regen calls so the schema and prompt agree.
const REGEN_SYSTEM_PROMPT_SUFFIX = `\n\nIMPORTANTE: Questa è una rigenerazione. Restituisci SOLO il campo "text" nel JSON — NON includere "followUpPrompts".`;

function buildRegenerationNote(options: RespondOptions): string {
  if (!options.previousAnswer) return "";
  let note = `\n\nNota: questa è una rigenerazione. La tua risposta precedente era:\n"${options.previousAnswer}"`;
  if (options.userFeedback) {
    note += `\nFeedback dell'utente sulla risposta precedente: "${options.userFeedback}"`;
  }
  note += `\nFornisci una risposta diversa, migliorata tenendo conto del feedback se presente.`;
  return note;
}

function buildRespondMessage(
  options: RespondOptions,
  isFirst: boolean,
  isRephrase: boolean,
): string {
  const classificationNote = `Nota: l'utente ha classificato questa selezione come "${options.category}". Se questa classificazione non corrisponde al testo selezionato, adatta la risposta al testo effettivo invece di forzarla nella categoria indicata. Segnala brevemente la discrepanza se rilevante.`;
  const regenerationNote = buildRegenerationNote(options);

  if (isFirst && isRephrase) {
    const markedPassage = buildMarkedPassage(options.selectedText, options.surroundingContext);
    return `Passage: "${markedPassage}"\n\n${classificationNote}`;
  }
  if (isFirst) {
    // summary: no surrounding context — reliably prevents scope bleed for this strict task.
    // explanation: marked passage with context — allows contextually rich answers, minor bleed
    //   is acceptable; focusedSpan + resolvedReferents schema keeps pronoun resolution clean.
    // other categories: selectedText + plain context as before.
    const isExplanation =
      options.category === "confusing_passage" && options.prompt === "Spiegazione dettagliata";
    const isSummary =
      options.category === "confusing_passage" && options.prompt === "Riassunto";
    const header = isExplanation
      ? `Passaggio: "${buildMarkedPassage(options.selectedText, options.surroundingContext)}"`
      : isSummary
        ? `Testo selezionato: "${options.selectedText}"`
        : `Testo selezionato: "${options.selectedText}"\nContesto circostante: "${options.surroundingContext}"`;

    return `${header}
Categoria: ${options.category}

Domanda: ${options.prompt}${regenerationNote}

${classificationNote}`;
  }
  return `Domanda: ${options.prompt}${regenerationNote}\n\n${classificationNote}`;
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
    input: Pick<SelectionOptions, "selectedText" | "surroundingContext">,
  ): Promise<MinimalResponseResult> {
    const wordCount = input.selectedText.trim().split(/\s+/).length;
    const systemPrompt = wordCount >= CONFUSING_PASSAGE_WORD_THRESHOLD
      ? minimalPromptLong
      : minimalPromptShort;

    return llmClient.generateStructured({
      model: "gpt-4o-mini",
      systemPrompt,
      userPrompt: buildMinimalPrompt(input),
      schema: MinimalResponseSchema,
      schemaName: "minimal_response",
      temperature: 0.2,
      maxTokens: MINIMAL_RESPONSE_MAX_TOKENS,
    });
  },

  async classify(options: ClassifyOptions): Promise<ClassifyResult> {
    const wordCount = options.selectedText.trim().split(/\s+/).length;
    const result: ClassifyResult =
      wordCount >= CONFUSING_PASSAGE_WORD_THRESHOLD
        ? {
            category: "confusing_passage",
            rankedCategories: [
              { category: "confusing_passage", score: 1 },
              { category: "vocabulary", score: 0 },
              { category: "idiomatic_expression", score: 0 },
              { category: "verbal_phrasal_form", score: 0 },
              { category: "cultural_reference", score: 0 },
            ],
            prompts: PROMPTS_BY_CATEGORY,
          }
        : {
            ...(await llmClient.generateStructured({
              model: "gpt-4o-mini",
              systemPrompt: classifyResp_template_it,
              userPrompt: buildClassifyPrompt(options),
              schema: ClassifyResponseSchema,
              schemaName: "classify_result",
              temperature: 0.1,
            })),
            prompts: PROMPTS_BY_CATEGORY,
          };

    if (options.annotationId) {
      await annotationRepository.updateClassification(options.annotationId, {
        category: result.category,
        rankedCategories: result.rankedCategories,
      });
    }

    return result;
  },

  async respond(options: RespondOptions): Promise<RespondResult> {
    const isRegeneration = Boolean(options.interactionId);
    const existing = isRegeneration
      ? await annotationRepository.findInteractionById(options.interactionId!)
      : null;

    const resolvedAnnotationId = options.annotationId ?? existing?.annotationId;
    const annotation = resolvedAnnotationId
      ? await annotationRepository.findById(resolvedAnnotationId)
      : null;

    const conversationId =
      options.conversationId ?? annotation?.conversationId ?? randomUUID();
    if (annotation && !annotation.conversationId) {
      await annotationRepository.setConversationId(annotation.id, conversationId);
    }

    const history = await conversationRepository.getHistory(conversationId);
    const isFirstMessage = history.length === 0;

    const isRephrase =
      options.category === "confusing_passage" && options.prompt === "Parafrasi";
    const userMessage = buildRespondMessage(options, isFirstMessage, isRephrase);
    const systemPrompt =
      getSystemPromptByLabel(options.category, options.prompt) ?? respondResp_template_it;

    if (isRegeneration) {
      const existingFollowUps = existing?.followUpPromptsIt ?? [];

      const regenResult = await llmClient.generateStructured({
        model: "gpt-4o-mini",
        systemPrompt: systemPrompt + REGEN_SYSTEM_PROMPT_SUFFIX,
        userPrompt: userMessage,
        history,
        schema: RegenerateResponseSchema,
        schemaName: "regenerate_result",
        temperature: 0.5,
        maxTokens: RESPOND_MAX_TOKENS,
      });

      await conversationRepository.appendMessages(conversationId, [
        { role: "user", content: userMessage },
        { role: "assistant", content: regenResult.text },
      ]);

      await annotationRepository.updateInteraction(options.interactionId!, {
        response: regenResult.text,
      });

      return {
        conversationId,
        interactionId: options.interactionId,
        text: regenResult.text,
        followUpPrompts: { it: existingFollowUps },
      };
    }

    const result = await llmClient.generateStructured({
      model: "gpt-4o-mini",
      systemPrompt,
      userPrompt: userMessage,
      history,
      schema: RespondResponseSchema,
      schemaName: "respond_result",
      temperature: 0.5,
      maxTokens: RESPOND_MAX_TOKENS,
    });

    await conversationRepository.appendMessages(conversationId, [
      { role: "user", content: userMessage },
      { role: "assistant", content: result.text },
    ]);

    let interactionId: string | undefined;
    if (options.annotationId) {
      const interaction = await annotationRepository.createInteraction({
        annotationId: options.annotationId,
        prompt: options.prompt,
        response: result.text,
        category: options.category,
        followUpPromptsIt: result.followUpPrompts.it,
      });
      interactionId = interaction.id;
    }

    return { conversationId, interactionId, ...result };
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
