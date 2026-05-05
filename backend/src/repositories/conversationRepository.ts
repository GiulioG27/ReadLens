import type { ConversationMessage, ConversationRepository } from "../domain/types";

export type { ConversationRepository };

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
