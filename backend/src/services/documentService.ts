import { documentRepository } from "../repositories/documentRepository";

export const documentService = {
  async createDocument(data: { userId: string; title: string; author: string; content: string; charCount: number }) {
    return documentRepository.create(data);
  },

  async getDocuments(userId: string) {
    return documentRepository.findByUserId(userId);
  },

  async getDocument(id: string, userId: string) {
    return documentRepository.findById(id, userId);
  },

  async deleteDocument(id: string, userId: string) {
    return documentRepository.deleteById(id, userId);
  },
};
