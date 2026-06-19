import { prisma } from "../db";

export const participantRepository = {
  async findByCode(participantCode: string) {
    return prisma.participant.findUnique({ where: { participantCode } });
  },

  async create(data: { participantCode: string }) {
    return prisma.participant.create({ data });
  },
};
