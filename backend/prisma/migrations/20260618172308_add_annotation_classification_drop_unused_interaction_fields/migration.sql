/*
  Warnings:

  - You are about to drop the column `feedback` on the `Interaction` table. All the data in the column will be lost.
  - You are about to drop the column `userAnswer` on the `Interaction` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Annotation" ADD COLUMN     "category" TEXT,
ADD COLUMN     "rankedCategories" JSONB;

-- AlterTable
ALTER TABLE "Interaction" DROP COLUMN "feedback",
DROP COLUMN "userAnswer";
