import { analyticsRepository } from "../repositories/analyticsRepository";

export const analyticsService = {
  async logEvent(data: {
    documentId?: string;
    eventType: string;
    payload?: unknown;
  }) {
    return analyticsRepository.createEvent(data);
  },
};
