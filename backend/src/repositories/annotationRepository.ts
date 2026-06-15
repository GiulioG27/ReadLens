import { prisma } from "../db";

export const annotationRepository = {
  async create(data: {
    userId: string;
    documentId: string;
    selection: string;
    startOffset: number;
    endOffset: number;
    minimalResponse: { it: string };
  }) {
    return prisma.annotation.create({ data });
  },

  async findByUserId(userId: string, documentId?: string) {
    return prisma.annotation.findMany({
      where: documentId ? { userId, documentId } : { userId },
      include: { interactions: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  },

  async createInteraction(data: {
    annotationId: string;
    mode: string;
    prompt: string;
    response: string;
    category?: string;
    followUpPromptsIt?: string[];
  }) {
    return prisma.interaction.create({ data });
  },

  async updateInteraction(id: string, data: {
    response: string;
    followUpPromptsIt: string[];
  }) {
    return prisma.interaction.update({ where: { id }, data });
  },

  async deleteAnnotationById(id: string, userId: string) {
    const annotation = await prisma.annotation.findUnique({ where: { id } });
    if (!annotation) {
      throw Object.assign(new Error("Annotation not found"), { status: 404 });
    }
    if (annotation.userId !== userId) {
      throw Object.assign(new Error("Forbidden"), { status: 403 });
    }
    await prisma.annotation.delete({ where: { id } });
  },

  async deleteInteractionById(id: string, userId: string) {
    const interaction = await prisma.interaction.findUnique({
      where: { id },
      include: { annotation: true },
    });
    if (!interaction) {
      throw Object.assign(new Error("Interaction not found"), { status: 404 });
    }
    if (interaction.annotation.userId !== userId) {
      throw Object.assign(new Error("Forbidden"), { status: 403 });
    }
    await prisma.interaction.delete({ where: { id } });
  },
};
