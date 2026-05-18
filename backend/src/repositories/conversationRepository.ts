import { prisma } from "../db";
import type { ConversationMessage, ConversationRepository } from "../domain/types";
import type { Message } from "../generated/prisma";

export type { ConversationRepository };

export const conversationRepository: ConversationRepository = {
  async getHistory(conversationId) {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!conversation) return [];
    return conversation.messages.map((m: Message) => ({
      role: m.role as ConversationMessage["role"],
      content: m.content,
    }));
  },

  async appendMessages(conversationId, messages) {
    await prisma.conversation.upsert({
      where: { id: conversationId },
      create: {
        id: conversationId,
        messages: { create: messages },
      },
      update: {
        messages: { create: messages },
      },
    });
  },
};
