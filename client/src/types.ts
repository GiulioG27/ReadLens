export type Language = "it" | "en";
export type TextDocument = { title: string; author: string; content: string };

export interface AnnotationData {
  id: string;
  selection: string;
  startOffset: number;
  endOffset: number;
  minimalResponse: { it: string; en: string };
}
