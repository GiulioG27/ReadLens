/*
  Warnings:

  - You are about to drop the column `author` on the `Document` table. All the data in the column will be lost.
  - You are about to drop the column `followUpPromptsEn` on the `Interaction` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Document" DROP COLUMN "author",
ADD COLUMN     "lastAccessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Interaction" DROP COLUMN "followUpPromptsEn";
