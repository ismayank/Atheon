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
  weighted?: boolean;
  id: string;
  weightKg: number;
  reps: number;
  done: boolean;
};

export type WorkoutExerciseItem = {
  id: string;
  name: string;
  muscle: string;
  nextWeightKg?: number | null;
  targetSets: number;
  sets: WorkoutSetItem[];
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
  consumedAt?: string;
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

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  text: string;
};
