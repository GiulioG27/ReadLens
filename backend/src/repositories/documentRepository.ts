import { prisma } from "../db";

export const documentRepository = {
  async create(data: { userId: string; title: string; content: string; charCount: number }) {
    return prisma.document.create({ data });
  },

  async findByUserId(userId: string) {
    return prisma.document.findMany({
      where: { userId },
      select: { id: true, title: true, createdAt: true, charCount: true, lastAccessedAt: true },
      orderBy: { lastAccessedAt: "desc" },
    });
  },

  async findById(id: string, userId: string) {
    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) throw Object.assign(new Error("Document not found"), { status: 404 });
    if (doc.userId !== userId) throw Object.assign(new Error("Forbidden"), { status: 403 });
    await prisma.document.update({ where: { id }, data: { lastAccessedAt: new Date() } });
    return doc;
  },

  async deleteById(id: string, userId: string) {
    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) throw Object.assign(new Error("Document not found"), { status: 404 });
    if (doc.userId !== userId) throw Object.assign(new Error("Forbidden"), { status: 403 });
    await prisma.document.delete({ where: { id } });
  },
};
