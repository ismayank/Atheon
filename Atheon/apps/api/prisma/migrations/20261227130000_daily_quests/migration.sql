CREATE TABLE "daily_quest_completions" (
    "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "date" DATE NOT NULL,
    "kind" VARCHAR(32) NOT NULL,
    "xp" INTEGER NOT NULL,
    "coins" INTEGER NOT NULL,
    PRIMARY KEY ("userId", "date", "kind")
);

ALTER TABLE "daily_quest_completions" ENABLE ROW LEVEL SECURITY;
