import express from "express";
import type { Request, Response } from "express";
import {
  minimalHandler,
  classifyHandler,
} from "./controllers/readingTool.controller";

const router = express.Router();

router.get("/", (req: Request, res: Response) => {
  res.send("Hello World!");
});
router.get("/api/hello", (req: Request, res: Response) => {
  res.json({ message: "Hello World!" });
});
//considera se usare modelli diversi per le due task
//selezione + contesto → traduzione o sinonimo contestuale (Haiku)
router.post("/api/minimal", minimalHandler);

// - [ ] `POST /api/classify` — selezione + contesto → categoria con score di confidenza per ciascuna (Sonnet)
router.post("/api/classify", classifyHandler);

// TODO: POST /api/respond — prompt + storia conversazione + lingua → risposta (Sonnet)
//router.post("/api/respond", respondHandler);

// TODO: POST /api/exercise — prompt Esercitati → incipit in inglese (Sonnet)
// router.post("/api/exercise", exerciseHandler);

// TODO: POST /api/feedback — risposta utente + incipit + lingua → feedback (Sonnet)
// router.post("/api/feedback", feedbackHandler);

// TODO: Logica di retry automatico lato backend (N tentativi configurabile via env)

export default router;
