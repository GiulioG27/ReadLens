---
name: Backend Architecture
description: Layer structure and file responsibilities for the Express backend
type: project
---

Entry point: `backend/src/index.ts` — sets up Express, loads dotenv, mounts the router. NOTE: app.listen() is currently commented out, meaning the server does not start unless manually uncommented.

Router: `backend/src/router.ts` — mounts handlers; also contains dead code (Category/ClassifyRequest types that are unused placeholders for future routes).

Controller: `backend/src/controllers/readingTool.controller.ts` — validates request body fields and delegates to service. Language type is duplicated here and in the service.

Service: `backend/src/services/readingTool.service.ts` — builds LLM prompt and calls llmClient. Token estimation lives here.

LLM Client: `backend/src/llm/client.ts` — thin OpenAI SDK wrapper using the Responses API (`openAIClient.responses.create`). Returns `{ id, text }`.

Prompts: `backend/src/llm/prompts/minimalResponse_it.ts` and `minimalResponse_en.ts` — plain template-literal system prompts exported as default strings.

**Why:** First review session — establishing baseline understanding of the backend structure.
**How to apply:** Use this to orient future reviews, understand where new routes/features should be placed, and catch layering violations.
