---
name: Recurring Issues
description: Structural and safety gaps found in the first backend review pass
type: project
---

1. **No global error handler** — unhandled async errors in controllers crash the process or return empty responses. No `next(err)` pattern used anywhere.
2. **Unsafe `as` cast on req.body** — controller casts `req.body as MinimalRequest` without runtime validation; any malformed JSON body bypasses the type system.
3. **app.listen() commented out** — server does not actually start. Presumably intentional during dev with tsx, but dangerous if missed in production build.
4. **CORS middleware commented out** — will be needed before any browser client can call the API on a different origin.
5. **Language type duplicated** — defined independently in controller and service instead of a shared types file.
6. **Dead code in router** — `Category` and `ClassifyRequest` types defined but never used.
7. **No input length caps** — selectedText and surroundingContext are unbounded; a malicious or buggy client can send arbitrarily large strings to the LLM, increasing cost and latency.
8. **Dynamic max_tokens estimation is fragile** — word-count heuristic can underestimate for code, URLs, or non-ASCII text.

**Why:** Captured after first review session.
**How to apply:** Flag these patterns if they recur in new code. Prioritise error handling and input validation when those routes are implemented.
