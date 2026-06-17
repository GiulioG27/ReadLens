# Backend API Reference

All endpoints accept and return `application/json`. All POST endpoints return `400` with a `{ error }` object on validation failure.

---

## Shared types

```
language       "it" | "en"

category       "vocabulary" | "idiomatic_expression" | "verbal_phrasal_form"
             | "cultural_reference" | "confusing_passage"

SuggestedPrompt  { id: string, label: string }

PromptsByCategory
  Record<category, {
    comprehension: SuggestedPrompt[]
    practice:      SuggestedPrompt[]
  }>
```

---

## POST /api/minimal

Quick contextual translation or synonym for a selected word or phrase.

**Request**
```json
{
  "selectedText":       string (1–1000),
  "surroundingContext": string (1–3000),
  "language":           language
}
```

**Response**
```json
{ "response": string }
```

---

## POST /api/classify

Classifies the selection into one of five categories and returns ranked confidence scores plus suggested prompts for each interaction mode.

**Request**
```json
{
  "selectedText":       string (1–1000),
  "surroundingContext": string (1–3000),
  "language":           language
}
```

**Response**
```json
{
  "category": category,
  "rankedCategories": [
    { "category": category, "score": number }
  ],
  "prompts": PromptsByCategory
}
```

---

## POST /api/respond

Answers a comprehension question about the selection. Stateful: returns a `conversationId` that can be passed on subsequent calls to continue the conversation.

**Request**
```json
{
  "selectedText":       string (1–1000),
  "surroundingContext": string (1–3000),
  "category":           category,
  "prompt":             string (1–500),
  "conversationId":     string (UUID, optional — omit on first turn),
  "language":           language
}
```

**Response**
```json
{
  "conversationId":  string (UUID),
  "text":            string,
  "followUpPrompts": string[] (2–3 items)
}
```

---

## POST /api/exercise

Opens a practice exercise for the selection. Returns a plain-English instruction (`incipit`) and a `conversationId` that must be passed to `/api/feedback`.

**Request**
```json
{
  "selectedText":       string (1–1000),
  "surroundingContext": string (1–3000),
  "category":           category,
  "prompt":             string (1–500),
  "language":           language
}
```

> Note: `language` is validated but currently unused — the incipit is always in English.

**Response**
```json
{
  "incipit":        string,
  "conversationId": string (UUID)
}
```

---

## POST /api/feedback

Evaluates the student's written answer to the exercise opened by `/api/exercise`. The `conversationId` links back to the exercise session.

**Request**
```json
{
  "conversationId": string (UUID),
  "userAnswer":     string (1–2000),
  "language":       language
}
```

**Response**
```json
{ "feedback": string }
```

**Errors**
- `404` — `conversationId` does not match any stored exercise session
