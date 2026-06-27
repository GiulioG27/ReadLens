import express from "express";
import {
  minimalHandler,
  classifyHandler,
  respondHandler,
  // exerciseHandler,      // practice mode deferred — see backend/src/_future/practice/
  // feedbackHandler,
  // practicePromptsHandler,
  createAnnotationHandler,
  getAnnotationsHandler,
  deleteAnnotationHandler,
  deleteInteractionHandler,
  updateInteractionSavedStatusHandler,
} from "./controllers/readingTool.controller";
import {
  createDocumentHandler,
  listDocumentsHandler,
  getDocumentHandler,
  deleteDocumentHandler,
} from "./controllers/document.controller";
import {
  loginHandler,
  meHandler,
  markWalkthroughSeenHandler,
} from "./controllers/participant.controller";
import { logEventHandler } from "./controllers/analytics.controller";
import { requireAuth } from "./middleware/requireAuth";
import { loginLimiter } from "./middleware/loginRateLimit";

const router = express.Router();

//considera se usare modelli diversi per le due task
//selezione + contesto → traduzione o sinonimo contestuale (Haiku)
router.post("/api/minimal", minimalHandler);

// selezione + contesto → categoria con score di confidenza per ciascuna + prompt suggeriti per categoria/modalità
router.post("/api/classify", classifyHandler);

// selezione + contesto + categoria + prompt utente + storia conversazione → risposta + 2-3 prompt di esplorazione suggeriti
router.post("/api/respond", respondHandler);

// practice mode deferred — routes commented out, code in backend/src/_future/practice/
// router.post("/api/exercise", exerciseHandler);
// router.post("/api/feedback", feedbackHandler);
// router.post("/api/practice-prompts", practicePromptsHandler);

router.post("/api/documents", requireAuth, createDocumentHandler);
router.get("/api/documents", requireAuth, listDocumentsHandler);
router.get("/api/documents/:id", requireAuth, getDocumentHandler);
router.delete("/api/documents/:id", requireAuth, deleteDocumentHandler);

router.post("/api/annotations", requireAuth, createAnnotationHandler);
router.get("/api/annotations", requireAuth, getAnnotationsHandler);
router.delete("/api/annotations/:id", requireAuth, deleteAnnotationHandler);
router.delete("/api/interactions/:id", requireAuth, deleteInteractionHandler);
router.patch("/api/interactions/:id/saved", requireAuth, updateInteractionSavedStatusHandler);

// participantCode -> userId, looked up against rows provisioned ahead of time (no self-enrollment)
router.post("/api/participants/login", loginLimiter, loginHandler);
router.get("/api/participants/me", requireAuth, meHandler);
router.post("/api/participants/walkthrough-seen", requireAuth, markWalkthroughSeenHandler);

// fire-and-forget behavioral event logging for the deployment study
router.post("/api/analytics/events", requireAuth, logEventHandler);

// TODO: Logica di retry automatico lato backend (N tentativi configurabile via env)

export default router;
