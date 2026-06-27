import { annotationRepository } from "../repositories/annotationRepository";

export const annotationService = {
  async createAnnotation(data: {
    userId: string;
    documentId: string;
    selection: string;
    startOffset: number;
    endOffset: number;
    minimalResponse: { it: string };
  }) {
    return annotationRepository.create(data);
  },

  async getAnnotationsByUserId(userId: string, documentId?: string) {
    return annotationRepository.findByUserId(userId, documentId);
  },

  async deleteAnnotation(id: string, userId: string) {
    return annotationRepository.deleteAnnotationById(id, userId);
  },

  async deleteInteraction(id: string, userId: string) {
    return annotationRepository.deleteInteractionById(id, userId);
  },

  async updateInteractionSavedStatus(id: string, userId: string, savedToNote: boolean) {
    return annotationRepository.updateInteractionSavedStatus(id, userId, savedToNote);
  },
};
