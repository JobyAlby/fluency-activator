-- CreateEnum
CREATE TYPE "AudioJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- AlterTable
ALTER TABLE "BoxCombination" ADD COLUMN     "metadata" JSONB;

-- AlterTable
ALTER TABLE "ExerciseRevision" ADD COLUMN     "metadata" JSONB;

-- AlterTable
ALTER TABLE "FluencyBox" ADD COLUMN     "linguisticDimensions" JSONB,
ADD COLUMN     "metadata" JSONB;

-- CreateTable
CREATE TABLE "AudioAsset" (
    "id" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "storageDriver" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'GENERATED',
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "voice" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en-US',
    "speakingStyle" TEXT,
    "speakingRate" DOUBLE PRECISION,
    "text" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'audio/mpeg',
    "byteSize" INTEGER NOT NULL,
    "durationMs" INTEGER,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AudioAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseAudioLink" (
    "id" TEXT NOT NULL,
    "exerciseRevisionId" TEXT NOT NULL,
    "audioAssetId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'PRIMARY',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseAudioLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudioGenerationJob" (
    "id" TEXT NOT NULL,
    "pgBossJobId" TEXT,
    "exerciseRevisionId" TEXT,
    "cacheKey" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "voice" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en-US',
    "speakingStyle" TEXT,
    "speakingRate" DOUBLE PRECISION,
    "status" "AudioJobStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "reusedCache" BOOLEAN NOT NULL DEFAULT false,
    "audioAssetId" TEXT,
    "errorMessage" TEXT,
    "requestedById" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AudioGenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudioBudgetPolicy" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "paidTtsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "dailyCharLimit" INTEGER NOT NULL DEFAULT 10000,
    "monthlyCharLimit" INTEGER NOT NULL DEFAULT 100000,
    "dailyCostLimitUsd" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "monthlyCostLimitUsd" DOUBLE PRECISION NOT NULL DEFAULT 50.0,
    "maxConcurrentJobs" INTEGER NOT NULL DEFAULT 2,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "defaultProvider" TEXT NOT NULL DEFAULT 'windows',
    "defaultVoice" TEXT NOT NULL DEFAULT 'Kore',
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AudioBudgetPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiUsageLedger" (
    "id" TEXT NOT NULL,
    "jobId" TEXT,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "characters" INTEGER NOT NULL,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "providerReportedUnits" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiUsageLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AudioAsset_cacheKey_key" ON "AudioAsset"("cacheKey");

-- CreateIndex
CREATE INDEX "AudioAsset_provider_createdAt_idx" ON "AudioAsset"("provider", "createdAt");

-- CreateIndex
CREATE INDEX "ExerciseAudioLink_audioAssetId_idx" ON "ExerciseAudioLink"("audioAssetId");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseAudioLink_exerciseRevisionId_role_key" ON "ExerciseAudioLink"("exerciseRevisionId", "role");

-- CreateIndex
CREATE INDEX "AudioGenerationJob_status_createdAt_idx" ON "AudioGenerationJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AudioGenerationJob_cacheKey_idx" ON "AudioGenerationJob"("cacheKey");

-- CreateIndex
CREATE UNIQUE INDEX "ApiUsageLedger_jobId_key" ON "ApiUsageLedger"("jobId");

-- CreateIndex
CREATE INDEX "ApiUsageLedger_createdAt_status_idx" ON "ApiUsageLedger"("createdAt", "status");

-- AddForeignKey
ALTER TABLE "ExerciseAudioLink" ADD CONSTRAINT "ExerciseAudioLink_exerciseRevisionId_fkey" FOREIGN KEY ("exerciseRevisionId") REFERENCES "ExerciseRevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseAudioLink" ADD CONSTRAINT "ExerciseAudioLink_audioAssetId_fkey" FOREIGN KEY ("audioAssetId") REFERENCES "AudioAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudioGenerationJob" ADD CONSTRAINT "AudioGenerationJob_exerciseRevisionId_fkey" FOREIGN KEY ("exerciseRevisionId") REFERENCES "ExerciseRevision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudioGenerationJob" ADD CONSTRAINT "AudioGenerationJob_audioAssetId_fkey" FOREIGN KEY ("audioAssetId") REFERENCES "AudioAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
