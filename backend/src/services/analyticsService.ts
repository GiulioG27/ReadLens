import { analyticsRepository } from "../repositories/analyticsRepository";

export const analyticsService = {
  async logEvent(data: {
    participantId: string;
    documentId?: string;
    eventType: string;
    payload?: unknown;
  }) {
    return analyticsRepository.createEvent(data);
  },
};
