import { participantRepository } from "../repositories/participantRepository";

export const participantService = {
  async login(participantCode: string) {
    const participant = await participantRepository.findByCode(participantCode);
    if (!participant) {
      throw Object.assign(new Error("Codice partecipante non valido"), { status: 404 });
    }
    return participant;
  },

  async markWalkthroughSeen(participantId: string) {
    await participantRepository.markWalkthroughSeen(participantId);
  },
};
