export type Language = "it" | "en";
export type TextDocument = { title: string; content: string };

export interface DocumentMeta {
  id: string;
  title: string;
  createdAt: string;
  charCount: number;
  lastAccessedAt: string;
}

export interface InteractionData {
  id: string;
  prompt: string;
  response: string;
  category: string;
  followUpPromptsIt: string[];
  savedToNote: boolean;
  createdAt: string;
}

export interface AnnotationData {
  id: string;
  selection: string;
  startOffset: number;
  endOffset: number;
  minimalResponse: { it: string };
  category?: string | null;
  rankedCategories?: { category: string; score: number }[] | null;
  interactions?: InteractionData[];
}
