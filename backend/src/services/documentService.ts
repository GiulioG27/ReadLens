import { documentRepository } from "../repositories/documentRepository";

export const documentService = {
  async createDocument(data: { title: string; content: string; charCount: number }) {
    return documentRepository.create(data);
  },

  async getDocuments() {
    return documentRepository.findAll();
  },

  async getDocument(id: string) {
    return documentRepository.findById(id);
  },

  async deleteDocument(id: string) {
    return documentRepository.deleteById(id);
  },
};
