INSERT INTO exercises
  (id, name, description, type, "primaryMuscleGroup", "secondaryMuscles", equipment, instructions, "updatedAt")
VALUES
  ('06522821-d9f3-4e6a-83f1-826adb152606', 'Push-up', 'Bodyweight horizontal press.', 'STRENGTH', 'CHEST',
   ARRAY['TRICEPS','SHOULDERS']::"MuscleGroup"[], ARRAY['NONE']::"Equipment"[],
   ARRAY['Start in a high plank.', 'Bend your elbows to lower with control, then press up.'], CURRENT_TIMESTAMP),
  ('03de7344-53c9-48c6-92ca-0197a2093a92', 'Dumbbell row', 'Single-arm pulling exercise.', 'STRENGTH', 'BACK',
   ARRAY['BICEPS']::"MuscleGroup"[], ARRAY['DUMBBELL']::"Equipment"[],
   ARRAY['Hinge at the hips with a neutral back.', 'Draw one dumbbell toward your hip, then lower it slowly.'], CURRENT_TIMESTAMP),
  ('83d04799-2ab6-4dee-9549-ed2a9d7ef233', 'Bodyweight squat', 'Lower-body squat without external load.', 'STRENGTH', 'QUADRICEPS',
   ARRAY['GLUTES']::"MuscleGroup"[], ARRAY['NONE']::"Equipment"[],
   ARRAY['Stand with your feet comfortably apart.', 'Bend at the hips and knees, then stand back up.'], CURRENT_TIMESTAMP),
  ('c2e91684-3f20-479c-8ebc-f39c85a8738f', 'Bench press', 'Supine barbell press.', 'STRENGTH', 'CHEST',
   ARRAY['TRICEPS','SHOULDERS']::"MuscleGroup"[], ARRAY['BARBELL','BENCH']::"Equipment"[],
   ARRAY['Set up with appropriate safety supports.', 'Lower the bar with control and press it back up.'], CURRENT_TIMESTAMP),
  ('d69a3bb8-6591-4a60-9879-f53063acc486', 'Plank', 'Static trunk stability hold.', 'STRENGTH', 'ABS',
   ARRAY[]::"MuscleGroup"[], ARRAY['NONE']::"Equipment"[],
   ARRAY['Rest on your forearms and toes.', 'Hold a straight line through your torso while breathing steadily.'], CURRENT_TIMESTAMP),
  ('21af7395-fb9e-42d2-bd23-1293ba2081aa', 'Walking', 'Steady-paced walking.', 'CARDIO', 'FULL_BODY',
   ARRAY[]::"MuscleGroup"[], ARRAY['NONE']::"Equipment"[],
   ARRAY['Walk at a comfortable pace and record your time or distance.'], CURRENT_TIMESTAMP);
