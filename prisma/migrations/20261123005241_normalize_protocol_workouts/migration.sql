-- CreateEnum
CREATE TYPE "WorkoutItemType" AS ENUM ('EXERCISE', 'CARDIO', 'MOBILITY', 'STRETCH', 'WARMUP');

-- CreateTable
CREATE TABLE "protocol_sessions" (
    "id" UUID NOT NULL,
    "protocol_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "position" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "protocol_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "protocol_exercises" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "item_type" "WorkoutItemType" NOT NULL DEFAULT 'EXERCISE',
    "position" INTEGER NOT NULL,
    "sets" INTEGER,
    "reps_min" INTEGER,
    "reps_max" INTEGER,
    "duration_seconds" INTEGER,
    "rest_seconds" INTEGER,
    "cadence" VARCHAR(80),
    "pairing_group" VARCHAR(40),
    "instructions" TEXT,
    "source_page" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "protocol_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "protocol_sessions_protocol_id_position_idx" ON "protocol_sessions"("protocol_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "protocol_sessions_protocol_id_position_key" ON "protocol_sessions"("protocol_id", "position");

-- CreateIndex
CREATE INDEX "protocol_exercises_session_id_position_idx" ON "protocol_exercises"("session_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "protocol_exercises_session_id_position_key" ON "protocol_exercises"("session_id", "position");

-- AddForeignKey
ALTER TABLE "protocol_sessions" ADD CONSTRAINT "protocol_sessions_protocol_id_fkey" FOREIGN KEY ("protocol_id") REFERENCES "protocols"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "protocol_exercises" ADD CONSTRAINT "protocol_exercises_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "protocol_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
