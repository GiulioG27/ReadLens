# Analytics events

Every event is logged client-side via `logEvent(eventType, payload?, documentId?)` (`client/src/hooks/useAnalytics.ts`), which fires `POST /api/analytics/events` and ignores the response (no retry — see comment in that hook). The backend stores each call as one row in `AnalyticsEvent` (`backend/prisma/schema.prisma`):

| Column | Notes |
|---|---|
| `participantId` | taken from the authenticated session, not the request body |
| `documentId` | optional |
| `eventType` | free-text, max 100 chars |
| `payload` | arbitrary JSON, defaults to `{}` |
| `createdAt` | default now |

Use `npx tsx backend/scripts/exportAnalytics.ts` to dump all events to CSV.

## Event catalogue

| eventType | Payload | Fired when | Source |
|---|---|---|---|
| `document_opened` | `{ title }` | A document finishes loading in the reader (once per doc per page load) | `client/src/components/ReaderPage.tsx` |
| `document_added` | `{ title, charCount }` | A new document is imported into the library | `client/src/components/LibraryComponents/ImportPage.tsx` |
| `selection` | `{ selectedText, startOffset, endOffset, isNew }` | The user makes a drag-selection in the text (new passage, or re-selecting an existing annotation's exact bounds) | `client/src/hooks/useReaderState.ts` |
| `annotation_created` | `{ annotationId, selectedText }` | A new annotation is persisted from a selection | `client/src/hooks/useReaderState.ts` |
| `annotation_classified` | `{ annotationId, category, rankedCategories }` | The LLM classification call for an annotation returns (only for the real call, not synthetic/stored seeds) | `client/src/hooks/useClassification.ts` |
| `annotation_removed` | `{ annotationId }` | An annotation (note) is deleted | `client/src/hooks/useAnnotations.ts` |
| `note_opened` | `{ annotationIds }` | The user clicks an underlined word/passage to open its note | `client/src/hooks/useReaderState.ts` |
| `note_interaction_viewed` | `{ annotationId, interactionId }` | A past interaction inside a note is expanded | `client/src/components/AnnotationNote.tsx` |
| `interaction_removed` | `{ annotationId, interactionId }` | A single interaction is deleted from a note | `client/src/hooks/useAnnotations.ts` |
| `explore_more_clicked` | `{ annotationId }` | "Approfondisci" is clicked from a note, opening the Level 2 panel | `client/src/hooks/useReaderState.ts` |
| `past_interaction_viewed` | `{ annotationId, interactionIndex }` | A past interaction is expanded inside the Level 2 comprehension panel | `client/src/components/LevelTwoPanel/ComprehensionPanel.tsx` |
| `free_question_opened` | `{ annotationId }` | The free-text custom question input is opened in the comprehension panel | `client/src/components/LevelTwoPanel/ComprehensionPanel.tsx` |
| `prompt_clicked` | `{ annotationId, promptType, promptText, category }` | A suggested or custom prompt is submitted in the Level 2 panel | `client/src/components/LevelTwoPanel/InlinePanel.tsx` |
| `interaction_created` | `{ annotationId, interactionId }` | An LLM response to a prompt is persisted as a new interaction. Fires automatically on every successful answer — not tied to the user manually saving it to their note (see `answer_saved_to_note` below) | `client/src/hooks/useRespond.ts` |
| `answer_saved_to_note` | `{ annotationId, interactionId, saved, isPast }` | The user clicks the bookmark ("Salva nella nota" / "Rimuovi dalla nota") to manually save or unsave an answer — the current answer or a past interaction in the thread (`isPast`) | `client/src/components/LevelTwoPanel/ComprehensionPanel.tsx` |
| `regenerate_clicked` | `{ interactionId, hadFeedback }` for the current answer, or `{ interactionId, isPast: true }` when regenerating a past interaction in the thread | The user asks to regenerate a response | `client/src/hooks/useRespond.ts` |
| `answer_feedback_submitted` | `{ interactionId, feedbackText, context }` | Free-text feedback is submitted for a displayed answer — `context` is one of `"initial"` (fresh answer), `"regen"` (right before regenerating), `"reopened_note"` (a saved note reopened this session), or `"past"` (a past interaction in the thread) | `client/src/hooks/useRespond.ts`, `client/src/components/LevelTwoPanel/ComprehensionPanel.tsx` |
| `answer_rated` | `{ interactionId, rating: "positive" \| "negative", context }` | The user thumbs up/down a displayed answer. No longer limited to right-before-regenerating — see `context` values above | `client/src/hooks/useRespond.ts`, `client/src/components/LevelTwoPanel/ComprehensionPanel.tsx` |
| `long_selection_warning_shown` | `{ length }` | The "selection too long" toast appears | `client/src/components/SelectionPopover.tsx` |
| `long_selection_warning_dismissed` | `{ method: "auto" \| "close_button" }` | The long-selection toast is dismissed, either automatically or by the user | `client/src/components/SelectionPopover.tsx` |
| `walkthrough_started` | none | The one-time onboarding tour (react-joyride) starts for a participant who has never seen it | `client/src/hooks/useGuidedTour.ts` |
| `walkthrough_completed` | `{ stepIndex }` | The onboarding tour reaches its last step and finishes | `client/src/hooks/useGuidedTour.ts` |
| `walkthrough_skipped` | `{ stepIndex }` | The onboarding tour is dismissed before completion | `client/src/hooks/useGuidedTour.ts` |

23 distinct event types as of this writing.
