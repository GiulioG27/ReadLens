import { annotationRepository } from "../repositories/annotationRepository";

export const annotationService = {
  async getByUserId(userId: string) {
    return annotationRepository.findByUserId(userId);
  },
};
