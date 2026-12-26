-- Existing body metrics predate source tracking; preserve unknown provenance.
ALTER TABLE "body_metrics" ADD COLUMN "source" VARCHAR(32);

CREATE TABLE "activity_days" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "steps" INTEGER,
    "activeCalories" INTEGER,
    "distanceMeters" INTEGER,
    "source" VARCHAR(32) NOT NULL,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "activity_days_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "activity_days_userId_fkey" FOREIGN KEY ("userId")
      REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "activity_days_userId_date_key" ON "activity_days"("userId", "date");

CREATE TABLE "hydration_logs" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "amountMl" INTEGER NOT NULL,
    "source" VARCHAR(32) NOT NULL,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hydration_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hydration_logs_userId_fkey" FOREIGN KEY ("userId")
      REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "hydration_logs_userId_recordedAt_idx" ON "hydration_logs"("userId", "recordedAt");

CREATE TABLE "recovery_check_ins" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "sleepMinutes" INTEGER,
    "soreness" INTEGER,
    "source" VARCHAR(32) NOT NULL,
    "recordedAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "recovery_check_ins_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recovery_check_ins_userId_fkey" FOREIGN KEY ("userId")
      REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "recovery_check_ins_userId_date_key" ON "recovery_check_ins"("userId", "date");
