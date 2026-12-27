CREATE TABLE "voice_clones" (
    "id" UUID PRIMARY KEY,
    "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "providerVoiceId" VARCHAR(200) UNIQUE,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "voice_clones_userId_createdAt_idx" ON "voice_clones" ("userId", "createdAt");
ALTER TABLE "voice_clones" ENABLE ROW LEVEL SECURITY;
