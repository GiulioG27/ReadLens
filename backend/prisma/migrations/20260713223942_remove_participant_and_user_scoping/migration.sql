-- DropIndex
DROP INDEX "AnalyticsEvent_participantId_idx";

-- DropIndex
DROP INDEX "Document_userId_idx";

-- AlterTable
ALTER TABLE "AnalyticsEvent" DROP COLUMN "participantId";

-- AlterTable
ALTER TABLE "Annotation" DROP COLUMN "userId";

-- AlterTable
ALTER TABLE "Document" DROP COLUMN "userId";

-- DropTable
DROP TABLE "Participant";

