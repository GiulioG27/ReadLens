export type Language = "it" | "en";

export type SelectionOptions = {
  selectedText: string;
  surroundingContext: string;
  language: Language;
};
