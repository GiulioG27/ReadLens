import express from "express";
import {
  minimalHandler,
  classifyHandler,
  respondHandler,
  exerciseHandler,
  feedbackHandler,
  practicePromptsHandler,
  getAnnotationsHandler,
  deleteAnnotationHandler,
  deleteInteractionHandler,
} from "./controllers/readingTool.controller";
import {
  createDocumentHandler,
  listDocumentsHandler,
  getDocumentHandler,
  deleteDocumentHandler,
} from "./controllers/document.controller";

const router = express.Router();

//considera se usare modelli diversi per le due task
//selezione + contesto → traduzione o sinonimo contestuale (Haiku)
router.post("/api/minimal", minimalHandler);

// selezione + contesto → categoria con score di confidenza per ciascuna + prompt suggeriti per categoria/modalità
router.post("/api/classify", classifyHandler);

// selezione + contesto + categoria + prompt utente + storia conversazione → risposta + 2-3 prompt di esplorazione suggeriti
router.post("/api/respond", respondHandler);

// selezione + contesto + categoria + prompt pratica → incipit in inglese per l'attività
router.post("/api/exercise", exerciseHandler);

// risposta utente + conversationId + lingua → feedback in lingua
router.post("/api/feedback", feedbackHandler);

// selezione + contesto + categoria + lingua → 3 prompt di pratica specifici per il testo selezionato
router.post("/api/practice-prompts", practicePromptsHandler);

router.post("/api/documents", createDocumentHandler);
router.get("/api/documents", listDocumentsHandler);
router.get("/api/documents/:id", getDocumentHandler);
router.delete("/api/documents/:id", deleteDocumentHandler);

router.get("/api/annotations", getAnnotationsHandler);
router.delete("/api/annotations/:id", deleteAnnotationHandler);
router.delete("/api/interactions/:id", deleteInteractionHandler);

// TODO: Logica di retry automatico lato backend (N tentativi configurabile via env)

export default router;
