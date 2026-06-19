declare global {
  namespace Express {
    interface Request {
      participantId?: string;
    }
  }
}

export {};
