-- AlterTable
ALTER TABLE "Interaction" ADD COLUMN     "category" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "followUpPromptsEn" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "followUpPromptsIt" TEXT[] DEFAULT ARRAY[]::TEXT[];
