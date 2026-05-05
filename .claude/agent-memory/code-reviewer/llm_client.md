---
name: LLM Client
description: Details of the OpenAI client wrapper used for all LLM calls
type: project
---

Uses the OpenAI Node SDK's **Responses API** (`openAIClient.responses.create`), not the older Chat Completions API. This is the newer stateful API that supports `previous_response_id` for multi-turn continuity.

Default model: `gpt-4o-mini`. Temperature default: 0.2. Max tokens default: 300.

Returns `{ id: string, text: string }` where `text` comes from `response.output_text`.

The client is a plain object singleton (not a class). No retry logic, no timeout, no error handling at the client layer — errors propagate raw to the controller.

**Why:** Established in first review — critical for understanding how LLM calls work and what is missing (error handling, retries).
**How to apply:** Any future LLM feature should go through this client. Error handling and retry logic is the highest-priority gap.
