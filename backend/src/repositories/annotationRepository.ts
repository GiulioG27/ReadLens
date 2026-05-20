import { prisma } from "../db";

export const annotationRepository = {
  async create(data: {
    userId: string;
    selection: string;
    startOffset: number;
    endOffset: number;
    minimalResponse: { it: string; en: string };
  }) {
    return prisma.annotation.create({ data });
  },

  async findByUserId(userId: string) {
    return prisma.annotation.findMany({
      where: { userId },
      include: { interactions: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  },

  async createInteraction(data: {
    annotationId: string;
    mode: string;
    prompt: string;
    response: string;
  }) {
    return prisma.interaction.create({ data });
  },

  async deleteAnnotationById(id: string) {
    await prisma.annotation.delete({ where: { id } });
  },

  async deleteInteractionById(id: string) {
    await prisma.interaction.delete({ where: { id } });
  },
};
