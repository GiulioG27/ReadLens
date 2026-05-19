import { prisma } from "../db";

export const annotationRepository = {
  async findByUserId(userId: string) {
    return prisma.annotation.findMany({
      where: { userId },
      include: { interactions: true },
      orderBy: { createdAt: "desc" },
    });
  },
};
