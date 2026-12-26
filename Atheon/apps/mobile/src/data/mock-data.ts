export type GoalKey = 'bulking' | 'cutting' | 'maintenance';
export type MealCategory = 'Breakfast' | 'Lunch' | 'Evening snack' | 'Dinner' | 'Post-workout';
export type MuscleGroup = 'Chest' | 'Back' | 'Legs' | 'Arms' | 'Shoulders';

export type GoalPreset = {
  name: string;
  desc: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  workoutDays: number;
  stepGoal: number;
  waterGoalL: number;
};

export const GOAL_PRESETS: Record<GoalKey, GoalPreset> = {
  bulking: {
    name: 'Bulking',
    desc: 'Build lean muscle above maintenance',
    kcal: 2650,
    p: 165,
    c: 300,
    f: 75,
    workoutDays: 4,
    stepGoal: 10000,
    waterGoalL: 3.0,
  },
  cutting: {
    name: 'Cutting',
    desc: 'Lose body fat while keeping strength',
    kcal: 2100,
    p: 165,
    c: 210,
    f: 60,
    workoutDays: 5,
    stepGoal: 12000,
    waterGoalL: 3.5,
  },
  maintenance: {
    name: 'Maintenance',
    desc: 'Hold weight, improve performance',
    kcal: 2400,
    p: 150,
    c: 270,
    f: 70,
    workoutDays: 4,
    stepGoal: 10000,
    waterGoalL: 3.0,
  },
};

export type WorkoutSetItem = {
  id: string;
  weightKg: number;
  reps: number;
  done: boolean;
};

export type WorkoutExerciseItem = {
  id: string;
  name: string;
  muscle: MuscleGroup;
  targetSets: number;
  sets: WorkoutSetItem[];
};

export const INITIAL_WORKOUT_EXERCISES: WorkoutExerciseItem[] = [
  {
    id: 'ex-bench',
    name: 'Bench Press',
    muscle: 'Chest',
    targetSets: 3,
    sets: [
      { id: 's-1', weightKg: 50, reps: 10, done: true },
      { id: 's-2', weightKg: 50, reps: 12, done: true },
      { id: 's-3', weightKg: 52.5, reps: 8, done: true },
    ],
  },
  {
    id: 'ex-incline',
    name: 'Incline DB Press',
    muscle: 'Chest',
    targetSets: 3,
    sets: [
      { id: 's-4', weightKg: 22.5, reps: 10, done: true },
      { id: 's-5', weightKg: 22.5, reps: 9, done: true },
    ],
  },
  {
    id: 'ex-ohp',
    name: 'Shoulder Press',
    muscle: 'Shoulders',
    targetSets: 3,
    sets: [{ id: 's-6', weightKg: 17.5, reps: 10, done: false }],
  },
];

export const PREVIOUS_BENCH_BEST = {
  weightKg: 50,
  reps: 10,
  history: [
    { label: '50 × 10', weightKg: 50, reps: 10 },
    { label: '50 × 11', weightKg: 50, reps: 11 },
  ],
};

export type FoodDbItem = {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
};

export const INITIAL_FOOD_DB: FoodDbItem[] = [
  { id: 'paneer', name: 'Paneer', serving: '150 g', kcal: 400, p: 27, c: 6, f: 30 },
  { id: 'roti', name: 'Roti', serving: '1 piece', kcal: 120, p: 4, c: 22, f: 2 },
  { id: 'dal', name: 'Dal', serving: '1 bowl', kcal: 180, p: 9, c: 30, f: 3 },
  { id: 'rajma', name: 'Rajma', serving: '1 bowl', kcal: 220, p: 13, c: 36, f: 4 },
  { id: 'idli', name: 'Idli', serving: '2 pieces', kcal: 140, p: 4, c: 28, f: 1 },
  { id: 'poha', name: 'Poha', serving: '1 bowl', kcal: 250, p: 6, c: 45, f: 6 },
  { id: 'dosa', name: 'Dosa', serving: '1 piece', kcal: 130, p: 4, c: 24, f: 3 },
  { id: 'chicken', name: 'Chicken breast', serving: '150 g', kcal: 248, p: 46, c: 0, f: 5 },
  { id: 'eggs', name: 'Boiled eggs', serving: '2 eggs', kcal: 156, p: 12, c: 1, f: 11 },
  { id: 'curd', name: 'Greek curd', serving: '200 g', kcal: 140, p: 16, c: 8, f: 4 },
];

export type LoggedMealItem = {
  id: string;
  category: MealCategory;
  name: string;
  serving: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  source?: 'manual' | 'voice' | 'search';
};

export const INITIAL_LOGGED_MEALS: LoggedMealItem[] = [
  {
    id: 'm-1',
    category: 'Breakfast',
    name: 'Poha + 2 boiled eggs',
    serving: '1 serving',
    kcal: 420,
    p: 20,
    c: 48,
    f: 15,
    source: 'manual',
  },
  {
    id: 'm-2',
    category: 'Lunch',
    name: 'Chicken breast + 2 rotis + dal',
    serving: '1 plate',
    kcal: 600,
    p: 58,
    c: 64,
    f: 11,
    source: 'manual',
  },
];

export const SAMPLE_VOICE_PARSE: LoggedMealItem[] = [
  {
    id: 'v-1',
    category: 'Dinner',
    name: 'Roti × 2',
    serving: '2 pieces',
    kcal: 240,
    p: 8,
    c: 44,
    f: 4,
    source: 'voice',
  },
  {
    id: 'v-2',
    category: 'Dinner',
    name: 'Dal',
    serving: '1 bowl',
    kcal: 180,
    p: 9,
    c: 30,
    f: 3,
    source: 'voice',
  },
  {
    id: 'v-3',
    category: 'Dinner',
    name: 'Paneer',
    serving: '150 g',
    kcal: 400,
    p: 27,
    c: 6,
    f: 30,
    source: 'voice',
  },
];

export const WEEKLY_STEP_HISTORY = [
  { day: 'M', steps: 6200 },
  { day: 'T', steps: 8000 },
  { day: 'W', steps: 4500 },
  { day: 'T', steps: 9100 },
  { day: 'F', steps: 7000 },
  { day: 'S', steps: 5500 },
];

export const WEEKLY_VOLUME_HISTORY = [
  { day: 'M', kg: 1850 },
  { day: 'T', kg: 2400 },
  { day: 'W', kg: 860 },
  { day: 'T', kg: 2820 },
  { day: 'F', kg: 1620 },
  { day: 'S', kg: 1320 },
];

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  text: string;
};

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'c-1',
    role: 'user',
    text: 'How did I perform today compared to last week?',
  },
  {
    id: 'c-2',
    role: 'tool',
    text: 'get_workout_history → 14 sessions',
  },
  {
    id: 'c-3',
    role: 'assistant',
    text: 'Bench press is up 2 reps at 50 kg. Weekly volume is trending higher. Want me to build a meal plan for your remaining macros?',
  },
];
