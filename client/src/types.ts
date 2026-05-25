export type Language = "it" | "en";
export type TextDocument = { title: string; author: string; content: string };

export interface DocumentMeta {
  id: string;
  title: string;
  author: string;
  createdAt: string;
  charCount: number;
}

export interface InteractionData {
  id: string;
  mode: string;
  prompt: string;
  response: string;
  category: string;
  followUpPromptsIt: string[];
  followUpPromptsEn: string[];
  createdAt: string;
}

export interface AnnotationData {
  id: string;
  selection: string;
  startOffset: number;
  endOffset: number;
  minimalResponse: { it: string; en: string };
  interactions?: InteractionData[];
}
