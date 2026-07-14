import { prisma } from "../db";
import { Prisma } from "../generated/prisma";

export const annotationRepository = {
  async create(data: {
    documentId: string;
    selection: string;
    startOffset: number;
    endOffset: number;
    minimalResponse: { it: string };
  }) {
    return prisma.annotation.create({ data });
  },

  async findAll(documentId?: string) {
    return prisma.annotation.findMany({
      where: documentId ? { documentId } : undefined,
      include: { interactions: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  },

  async updateClassification(
    id: string,
    data: { category: string; rankedCategories: unknown },
  ) {
    return prisma.annotation.update({
      where: { id },
      data: {
        category: data.category,
        rankedCategories: data.rankedCategories as Prisma.InputJsonValue,
      },
    });
  },

  async findById(id: string) {
    return prisma.annotation.findUnique({ where: { id } });
  },

  async setConversationId(id: string, conversationId: string) {
    // Guarded: only ever sets it once, never clobbers a thread already in progress.
    await prisma.annotation.updateMany({
      where: { id, conversationId: null },
      data: { conversationId },
    });
  },

  async createInteraction(data: {
    annotationId: string;
    prompt: string;
    response: string;
    category?: string;
    followUpPromptsIt?: string[];
  }) {
    return prisma.interaction.create({ data });
  },

  async findInteractionById(id: string) {
    return prisma.interaction.findUnique({ where: { id } });
  },

  async updateInteraction(id: string, data: {
    response: string;
    followUpPromptsIt?: string[];
  }) {
    const updateData: { response: string; followUpPromptsIt?: string[] } = { response: data.response };
    if (data.followUpPromptsIt !== undefined) updateData.followUpPromptsIt = data.followUpPromptsIt;
    return prisma.interaction.update({ where: { id }, data: updateData });
  },

  async updateInteractionSavedStatus(id: string, savedToNote: boolean) {
    const interaction = await prisma.interaction.findUnique({ where: { id } });
    if (!interaction) throw Object.assign(new Error("Interaction not found"), { status: 404 });
    return prisma.interaction.update({ where: { id }, data: { savedToNote } });
  },

  async deleteAnnotationById(id: string) {
    const annotation = await prisma.annotation.findUnique({ where: { id } });
    if (!annotation) {
      throw Object.assign(new Error("Annotation not found"), { status: 404 });
    }
    await prisma.annotation.delete({ where: { id } });
  },

  async deleteInteractionById(id: string) {
    const interaction = await prisma.interaction.findUnique({ where: { id } });
    if (!interaction) {
      throw Object.assign(new Error("Interaction not found"), { status: 404 });
    }
    await prisma.interaction.delete({ where: { id } });
  },
};
