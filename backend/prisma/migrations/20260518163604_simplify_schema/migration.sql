/*
  Warnings:

  - You are about to drop the column `language` on the `Annotation` table. All the data in the column will be lost.
  - You are about to drop the column `textId` on the `Annotation` table. All the data in the column will be lost.
  - You are about to drop the `AnalyticsEvent` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "AnalyticsEvent" DROP CONSTRAINT "AnalyticsEvent_userId_fkey";

-- AlterTable
ALTER TABLE "Annotation" DROP COLUMN "language",
DROP COLUMN "textId";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'en';

-- DropTable
DROP TABLE "AnalyticsEvent";
