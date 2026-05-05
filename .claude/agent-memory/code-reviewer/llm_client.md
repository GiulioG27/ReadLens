---
name: LLM Client
description: Details of the OpenAI client wrapper used for all LLM calls
type: project
---

The client is a plain object singleton (not a class) with two methods that use **different OpenAI APIs**:

- `generateText` — uses the Responses API (`openAIClient.responses.create`). Stateful; supports `previous_response_id` for multi-turn continuity. Returns `{ id: string, text: string }` where `text` comes from `response.output_text`.
- `generateStructured` — uses Chat Completions (`openAIClient.chat.completions.parse`). Stateless; does not support `previous_response_id`. Returns `z.infer<T>` via `zodResponseFormat`.

Default model: `gpt-4o-mini`. Temperature default: 0.2. Max tokens default: 300.

**Known gap:** The API split is a correctness risk. `/api/respond` will need `previousResponseId` for conversation continuity — that parameter only works with the Responses API. `generateStructured` must be migrated to the Responses API before multi-turn structured endpoints are built.

**Known gap:** `generateStructured` does not handle `message.refusal` — if the model refuses, `message.parsed` is null and a generic error is thrown with no diagnostic info.

No retry logic, no timeout, no error handling at the client layer — errors propagate raw to the controller via `next(err)`.

**Why:** Established first review, updated after second review to capture API split issue.
**How to apply:** Any future LLM feature should go through this client. Unify to Responses API before implementing /api/respond.
