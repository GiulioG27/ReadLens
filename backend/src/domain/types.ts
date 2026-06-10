export type SelectionOptions = {
  selectedText: string;
  surroundingContext: string;
};

export type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ConversationRepository = {
  getHistory(conversationId: string): Promise<ConversationMessage[]>;
  appendMessages(conversationId: string, messages: ConversationMessage[]): Promise<void>;
};
