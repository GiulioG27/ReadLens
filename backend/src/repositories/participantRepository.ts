import { prisma } from "../db";

export const participantRepository = {
  async findByCode(participantCode: string) {
    return prisma.participant.findUnique({ where: { participantCode } });
  },

  async findById(id: string) {
    return prisma.participant.findUnique({ where: { id } });
  },

  async create(data: { participantCode: string }) {
    return prisma.participant.create({ data });
  },

  async markWalkthroughSeen(id: string) {
    return prisma.participant.update({
      where: { id },
      data: { hasSeenWalkthrough: true },
    });
  },
};
