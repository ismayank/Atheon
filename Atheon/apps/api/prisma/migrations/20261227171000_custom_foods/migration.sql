CREATE TABLE "custom_foods" (
    "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "name" VARCHAR(200) NOT NULL,
    "serving" VARCHAR(30) NOT NULL,
    "kcal" DECIMAL(8,2) NOT NULL,
    "p" DECIMAL(8,2) NOT NULL,
    "c" DECIMAL(8,2) NOT NULL,
    "f" DECIMAL(8,2) NOT NULL,
    PRIMARY KEY ("userId", "name")
);
ALTER TABLE "custom_foods" ENABLE ROW LEVEL SECURITY;
