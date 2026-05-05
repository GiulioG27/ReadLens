---
name: Recurring Issues
description: Structural and safety gaps found across backend review passes (updated after second pass)
type: project
---

**Resolved since first pass:**
- Global error handler now present (`errorHandler` in index.ts using `next(err)` pattern)
- Request body validated with Zod (`safeParse`) — no more unsafe `as` cast
- `app.listen()` is active
- CORS middleware is active (but still unconfigured — see open issues)
- `next(err)` used consistently in controllers

**Open issues after second pass:**

1. **Dual API split in llmClient** — `generateText` uses the Responses API (`openAIClient.responses.create`) while `generateStructured` uses Chat Completions (`openAIClient.chat.completions.parse`). These are not interchangeable. `previousResponseId` support is absent from Chat Completions; this will silently break `/api/respond` multi-turn continuity.

2. **No max-length caps on input fields** — `selectedText` and `surroundingContext` are unbounded strings forwarded directly to the LLM. Cost and latency risk. TODO comment exists but not yet implemented.

3. **LLM refusal not handled** — `generateStructured` throws a generic error when `message.parsed` is null, without checking `message.refusal`. This is a legitimate production scenario.

4. **CORS wildcard** — `cors()` with no config allows any origin. Should be locked to `CLIENT_ORIGIN` env var before deployment study.

5. **`classify` returns full prompt dictionary** — returns `PROMPTS_BY_CATEGORY[language]` (all 5 categories) instead of just the prompts for the classified category. Unintentional overexposure and misleading type.

6. **`Language` type duplicated** — defined locally in the service; will be redefined again in each new controller. Should be in `backend/src/domain/types.ts`.

7. **`estimateMaxTokens` scales upward with input length** — for a "minimal response" the cap should have a fixed ceiling (~60 tokens), not grow proportionally with the selection size.

8. **Scaffolding routes not removed** — `GET /` and `GET /api/hello` in router.ts. Health check is in index.ts instead of the router.

**Why:** Captured after second review session.
**How to apply:** Flag these patterns if they recur in new code. Priority order for fixing: API split > input caps > refusal handling > CORS config > classify payload.
