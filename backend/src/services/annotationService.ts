import { annotationRepository } from "../repositories/annotationRepository";

export const annotationService = {
  async getAnnotationsByUserId(userId: string) {
    return annotationRepository.findByUserId(userId);
  },

  async deleteAnnotation(id: string) {
    return annotationRepository.deleteAnnotationById(id);
  },

  async deleteInteraction(id: string) {
    return annotationRepository.deleteInteractionById(id);
  },
};
