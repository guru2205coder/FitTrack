/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Exercise {
  id: string;
  name: string;
  description?: string;
  sets: number;
  reps: string; // e.g., "10-12" or "10"
  videoUrl?: string;
}

export interface WorkoutPlan {
  id: string;
  day: string; // e.g., "Monday", "Chest Day"
  exercises: Exercise[];
  isGlobal?: boolean;
}

export interface SetLog {
  reps: number;
  weight: number;
}

export interface ExerciseLog {
  name: string;
  sets: SetLog[];
}

export interface WorkoutLog {
  id: string;
  userId: string;
  date: string; // ISO string
  exercises: ExerciseLog[];
  completed: boolean;
  planId?: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
  role?: 'admin' | 'user';
  membershipStatus?: 'active' | 'expired' | 'none';
  membershipExpiry?: string;
  assignedPlans?: string[];
  needsPasswordChange?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
  nutritionGoal?: NutritionGoal;
  physicalMetrics?: PhysicalMetrics;
}

export interface NutritionGoal {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export interface PhysicalMetrics {
  weight: number; // kg
  height: number; // cm
  age: number;
  gender: 'male' | 'female' | 'other';
  activityLevel: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active';
}

export type FoodCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodEntry {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  timestamp: string;
  category: FoodCategory;
}

export interface DailyNutrition {
  id: string; // YYYY-MM-DD
  userId: string;
  date: string;
  entries: FoodEntry[];
  totals: NutritionGoal;
}
