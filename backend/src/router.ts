import express from "express";
import type { Request, Response } from "express";
import { minimalHandler, classifyHandler } from "./controllers/readingTool.controller";

const router = express.Router();

router.get("/", (req: Request, res: Response) => {
  res.send("Hello World!");
});
router.get("/api/hello", (req: Request, res: Response) => {
  res.json({ message: "Hello World!" });
});

//let lastResponseId: string | null = null;

type Category =
  | "single_word"
  | "idiomatic_expression"
  | "verbal_phrasal_form"
  | "cultural_reference"
  | "confused_passage";

type ClassifyRequest = {
  selectedText: string;
  surroundingContext: string;
  language: string;
};

//selezione + contesto → traduzione o sinonimo contestuale (Haiku)
router.post("/api/minimal", minimalHandler);
router.post("/api/classify", classifyHandler);

// - [ ] `POST /api/classify` — selezione + contesto → categoria con score di confidenza per ciascuna (Sonnet)
// - [ ] `POST /api/respond` — prompt + storia conversazione + lingua → risposta (Sonnet)
// - [ ] `POST /api/exercise` — prompt Esercitati → incipit in inglese (Sonnet)
// - [ ] `POST /api/feedback` — risposta utente + incipit + lingua → feedback (Sonnet)
// - [ ] Logica di retry automatico lato backend (N tentativi configurabile via env)

export default router;
