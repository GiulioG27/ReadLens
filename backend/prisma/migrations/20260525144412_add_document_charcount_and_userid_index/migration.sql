-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "charCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Document_userId_idx" ON "Document"("userId");
