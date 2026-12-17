-- AlterEnum
ALTER TYPE "SessionMode" ADD VALUE 'MIXED_BOX_CHALLENGE';

-- AlterTable
ALTER TABLE "SessionAttempt" ADD COLUMN     "answeredBox" TEXT,
ADD COLUMN     "expectedBox" TEXT;

-- CreateIndex
CREATE INDEX "SessionAttempt_userId_expectedBox_answeredBox_idx" ON "SessionAttempt"("userId", "expectedBox", "answeredBox");
