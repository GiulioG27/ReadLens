import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import type { ConversationMessage } from "../domain/types";

const openAIClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// type GenerateTextOptions = {
//   model?: string;
//   prompt: string;
//   instructions?: string;
//   temperature?: number;
//   maxTokens?: number;
// };
//
// type GenerateTextResult = {
//   id: string;
//   text: string;
// };

type GenerateStructuredOptions<T extends z.ZodType> = {
  model?: string;
  systemPrompt: string;
  userPrompt: string;
  history?: ConversationMessage[];
  schema: T;
  schemaName: string;
  temperature?: number;
  maxTokens?: number;
};


export const llmClient = {
  // unused — was for exercise/practice mode, deferred (see backend/src/_future/practice/)
  // async generateText({
  //   model = "gpt-4o-mini",
  //   prompt,
  //   instructions,
  //   temperature = 0.2,
  //   maxTokens = 600,
  // }: GenerateTextOptions): Promise<GenerateTextResult> {
  //   const response = await openAIClient.responses.create({
  //     model,
  //     input: prompt,
  //     instructions,
  //     temperature,
  //     max_output_tokens: maxTokens,
  //   });
  //
  //   return { id: response.id, text: response.output_text };
  // },

  async generateStructured<T extends z.ZodType>({
    model = "gpt-4o-mini",
    systemPrompt,
    userPrompt,
    history = [],
    schema,
    schemaName,
    temperature = 0.2,
    maxTokens,
  }: GenerateStructuredOptions<T>): Promise<z.infer<T>> {
    const completion = await openAIClient.chat.completions.parse({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: userPrompt },
      ],
      response_format: zodResponseFormat(schema, schemaName), //converts it to a json
      temperature,
      ...(maxTokens !== undefined && { max_completion_tokens: maxTokens }),
    });

    //should we handle LLM refusal?
    const parsed = completion.choices[0]?.message.parsed;
    if (!parsed) throw new Error("No structured response from LLM");
    return parsed;
  },
};
