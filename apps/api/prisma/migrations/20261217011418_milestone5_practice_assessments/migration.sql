-- CreateEnum
CREATE TYPE "SessionMode" AS ENUM ('SEE_AND_SPEAK', 'LISTEN_AND_REPEAT', 'RAPID_FIRE', 'RANDOM_PRACTICE', 'WORD_TILES', 'FORMAL_ASSESSMENT');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "AnswerModality" AS ENUM ('SPOKEN', 'TYPED', 'WORD_TILES', 'MIXED');

-- CreateTable
CREATE TABLE "MasteryPolicy" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "level1Questions" INTEGER NOT NULL DEFAULT 8,
    "level2Questions" INTEGER NOT NULL DEFAULT 12,
    "level3Questions" INTEGER NOT NULL DEFAULT 16,
    "combinedQuestions" INTEGER NOT NULL DEFAULT 18,
    "overallAccuracyMin" DOUBLE PRECISION NOT NULL DEFAULT 0.85,
    "combinationAccuracyMin" DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    "boxAccuracyMin" DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    "requiredPassedAssessments" INTEGER NOT NULL DEFAULT 2,
    "minCategorySamples" INTEGER NOT NULL DEFAULT 4,
    "rollingEvidenceWindow" INTEGER NOT NULL DEFAULT 4,
    "requireSpokenForUnlock" BOOLEAN NOT NULL DEFAULT false,
    "rapidFireDefaultSeconds" INTEGER NOT NULL DEFAULT 60,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MasteryPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PracticeSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "SessionMode" NOT NULL,
    "boxCode" TEXT,
    "level" INTEGER NOT NULL,
    "isFormalAssessment" BOOLEAN NOT NULL DEFAULT false,
    "modality" "AnswerModality" NOT NULL DEFAULT 'MIXED',
    "timeLimitSeconds" INTEGER,
    "totalQuestions" INTEGER NOT NULL,
    "answeredQuestions" INTEGER NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "accuracy" DOUBLE PRECISION,
    "passed" BOOLEAN,
    "policySnapshot" JSONB,
    "status" "SessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PracticeSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IssuedSessionQuestion" (
    "id" TEXT NOT NULL,
    "opaqueToken" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "exerciseRevisionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "answered" BOOLEAN NOT NULL DEFAULT false,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "IssuedSessionQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionAttempt" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "issuedQuestionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "exerciseRevisionId" TEXT NOT NULL,
    "modality" "AnswerModality" NOT NULL,
    "submittedText" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "evaluationCode" TEXT NOT NULL,
    "errorCategories" TEXT[],
    "responseTimeMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserExerciseStats" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "spokenAttempts" INTEGER NOT NULL DEFAULT 0,
    "spokenCorrect" INTEGER NOT NULL DEFAULT 0,
    "typedAttempts" INTEGER NOT NULL DEFAULT 0,
    "typedCorrect" INTEGER NOT NULL DEFAULT 0,
    "consecutiveCorrect" INTEGER NOT NULL DEFAULT 0,
    "lastErrorCategories" TEXT[],
    "lastAttemptAt" TIMESTAMP(3),

    CONSTRAINT "UserExerciseStats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserLevelProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "boxCode" TEXT,
    "level" INTEGER NOT NULL,
    "unlocked" BOOLEAN NOT NULL DEFAULT false,
    "typedPassedCount" INTEGER NOT NULL DEFAULT 0,
    "spokenPassedCount" INTEGER NOT NULL DEFAULT 0,
    "totalPassedCount" INTEGER NOT NULL DEFAULT 0,
    "typedMastered" BOOLEAN NOT NULL DEFAULT false,
    "spokenMastered" BOOLEAN NOT NULL DEFAULT false,
    "spokenMasteryPending" BOOLEAN NOT NULL DEFAULT false,
    "levelCompleted" BOOLEAN NOT NULL DEFAULT false,
    "bestAccuracy" DOUBLE PRECISION,
    "lastAssessedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserLevelProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PracticeSession_userId_mode_status_idx" ON "PracticeSession"("userId", "mode", "status");

-- CreateIndex
CREATE INDEX "PracticeSession_userId_boxCode_level_isFormalAssessment_idx" ON "PracticeSession"("userId", "boxCode", "level", "isFormalAssessment");

-- CreateIndex
CREATE UNIQUE INDEX "IssuedSessionQuestion_opaqueToken_key" ON "IssuedSessionQuestion"("opaqueToken");

-- CreateIndex
CREATE INDEX "IssuedSessionQuestion_sessionId_answered_idx" ON "IssuedSessionQuestion"("sessionId", "answered");

-- CreateIndex
CREATE UNIQUE INDEX "IssuedSessionQuestion_sessionId_position_key" ON "IssuedSessionQuestion"("sessionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "SessionAttempt_issuedQuestionId_key" ON "SessionAttempt"("issuedQuestionId");

-- CreateIndex
CREATE INDEX "SessionAttempt_userId_exerciseId_idx" ON "SessionAttempt"("userId", "exerciseId");

-- CreateIndex
CREATE INDEX "SessionAttempt_sessionId_idx" ON "SessionAttempt"("sessionId");

-- CreateIndex
CREATE INDEX "UserExerciseStats_userId_lastAttemptAt_idx" ON "UserExerciseStats"("userId", "lastAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserExerciseStats_userId_exerciseId_key" ON "UserExerciseStats"("userId", "exerciseId");

-- CreateIndex
CREATE INDEX "UserLevelProgress_userId_boxCode_level_idx" ON "UserLevelProgress"("userId", "boxCode", "level");

-- CreateIndex
CREATE UNIQUE INDEX "UserLevelProgress_userId_scopeKey_key" ON "UserLevelProgress"("userId", "scopeKey");

-- AddForeignKey
ALTER TABLE "PracticeSession" ADD CONSTRAINT "PracticeSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IssuedSessionQuestion" ADD CONSTRAINT "IssuedSessionQuestion_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PracticeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IssuedSessionQuestion" ADD CONSTRAINT "IssuedSessionQuestion_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IssuedSessionQuestion" ADD CONSTRAINT "IssuedSessionQuestion_exerciseRevisionId_fkey" FOREIGN KEY ("exerciseRevisionId") REFERENCES "ExerciseRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionAttempt" ADD CONSTRAINT "SessionAttempt_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PracticeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionAttempt" ADD CONSTRAINT "SessionAttempt_issuedQuestionId_fkey" FOREIGN KEY ("issuedQuestionId") REFERENCES "IssuedSessionQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionAttempt" ADD CONSTRAINT "SessionAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionAttempt" ADD CONSTRAINT "SessionAttempt_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionAttempt" ADD CONSTRAINT "SessionAttempt_exerciseRevisionId_fkey" FOREIGN KEY ("exerciseRevisionId") REFERENCES "ExerciseRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserExerciseStats" ADD CONSTRAINT "UserExerciseStats_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserExerciseStats" ADD CONSTRAINT "UserExerciseStats_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserLevelProgress" ADD CONSTRAINT "UserLevelProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
