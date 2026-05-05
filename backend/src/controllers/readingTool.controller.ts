import type { Request, Response } from "express";
import { readingToolService } from "../services/readingTool.service";

type Language = "it" | "en";

type MinimalRequest = {
  selectedText: string;
  surroundingContext: string;
  language: Language;
};

export async function minimalHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const { selectedText, surroundingContext, language } =
    req.body as MinimalRequest;

  if (!selectedText || !surroundingContext || !language) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  if (language !== "it" && language !== "en") {
    res.status(400).json({ error: "language must be 'it' or 'en'" });
    return;
  }

  const result = await readingToolService.getMinimalResponse({
    selectedText,
    surroundingContext,
    language,
  });

  res.json(result);
}
