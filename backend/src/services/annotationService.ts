import { annotationRepository } from "../repositories/annotationRepository";

export const annotationService = {
  async createAnnotation(data: {
    documentId: string;
    selection: string;
    startOffset: number;
    endOffset: number;
    minimalResponse: { it: string };
  }) {
    return annotationRepository.create(data);
  },

  async getAnnotations(documentId?: string) {
    return annotationRepository.findAll(documentId);
  },

  async deleteAnnotation(id: string) {
    return annotationRepository.deleteAnnotationById(id);
  },

  async deleteInteraction(id: string) {
    return annotationRepository.deleteInteractionById(id);
  },

  async updateInteractionSavedStatus(id: string, savedToNote: boolean) {
    return annotationRepository.updateInteractionSavedStatus(id, savedToNote);
  },
};
