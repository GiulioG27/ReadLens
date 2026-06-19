import { prisma } from "../db";
import { Prisma } from "../generated/prisma";

export const analyticsRepository = {
  async createEvent(data: {
    participantId: string;
    documentId?: string;
    eventType: string;
    payload?: unknown;
  }) {
    return prisma.analyticsEvent.create({
      data: {
        participantId: data.participantId,
        documentId: data.documentId,
        eventType: data.eventType,
        payload: (data.payload ?? {}) as Prisma.InputJsonValue,
      },
    });
  },

  async listAllEvents() {
    return prisma.analyticsEvent.findMany({ orderBy: { createdAt: "asc" } });
  },
};
