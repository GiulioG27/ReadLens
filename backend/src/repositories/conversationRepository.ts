import type { ConversationMessage } from "../llm/client";

export type ConversationRepository = {
  getHistory(conversationId: string): Promise<ConversationMessage[]>;
  appendMessages(conversationId: string, messages: ConversationMessage[]): Promise<void>;
};

const store = new Map<string, ConversationMessage[]>();

export const conversationRepository: ConversationRepository = {
  async getHistory(conversationId) {
    return store.get(conversationId) ?? [];
  },

  async appendMessages(conversationId, messages) {
    const existing = store.get(conversationId) ?? [];
    store.set(conversationId, [...existing, ...messages]);
  },
};
