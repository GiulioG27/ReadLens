import { prisma } from "../db";

export const documentRepository = {
  async create(data: { title: string; content: string; charCount: number }) {
    return prisma.document.create({ data });
  },

  async findAll() {
    return prisma.document.findMany({
      select: { id: true, title: true, createdAt: true, charCount: true, lastAccessedAt: true },
      orderBy: { lastAccessedAt: "desc" },
    });
  },

  async findById(id: string) {
    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) throw Object.assign(new Error("Document not found"), { status: 404 });
    await prisma.document.update({ where: { id }, data: { lastAccessedAt: new Date() } });
    return doc;
  },

  async deleteById(id: string) {
    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) throw Object.assign(new Error("Document not found"), { status: 404 });
    await prisma.document.delete({ where: { id } });
  },
};
