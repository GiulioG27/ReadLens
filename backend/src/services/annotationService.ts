import { annotationRepository } from "../repositories/annotationRepository";

export const annotationService = {
  async getAnnotationsByUserId(userId: string, documentId?: string) {
    return annotationRepository.findByUserId(userId, documentId);
  },

  async deleteAnnotation(id: string, userId: string) {
    return annotationRepository.deleteAnnotationById(id, userId);
  },

  async deleteInteraction(id: string, userId: string) {
    return annotationRepository.deleteInteractionById(id, userId);
  },
};
