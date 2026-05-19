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
      include: { interactions: true },
      orderBy: { createdAt: "desc" },
    });
  },
};
