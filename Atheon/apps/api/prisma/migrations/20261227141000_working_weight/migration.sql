ALTER TABLE workout_session_exercises
  ADD COLUMN "nextWeightKg" DECIMAL(7,2) CHECK ("nextWeightKg" >= 0);
