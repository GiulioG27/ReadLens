/*
  Warnings:

  - Added the required column `minimalResponse` to the `Annotation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Annotation" ADD COLUMN     "minimalResponse" JSONB NOT NULL;
