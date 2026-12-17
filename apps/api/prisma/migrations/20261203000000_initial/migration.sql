CREATE TABLE "Pattern" (
    "box" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "verb" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "acceptedAnswers" TEXT[] NOT NULL,
    "audioUrl" TEXT NOT NULL,

    CONSTRAINT "Pattern_pkey" PRIMARY KEY ("box", "level", "subject", "verb", "id")
);

CREATE UNIQUE INDEX "Pattern_box_level_subject_verb_position_key" ON "Pattern"("box", "level", "subject", "verb", "position");
