// 저장한 식단의 날짜, 시각, 끼니, 인원 고치기

import { roundMicros } from '../../supabase/functions/meal-photo/analysis.ts';
import type { MealType } from './mealTime';
import type { MealRecord } from './types';

export interface MealEdit {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  mealType: MealType;
  people: number; // 함께 먹은 총 인원 (환자 포함)
  rescale: boolean; // 인원이 바뀐 만큼 영양소도 다시 나눌지
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// 인원이 바뀌면 환자 몫이 (전 인원 ÷ 새 인원)배가 됨. 1명분으로 저장된 식사를 2명이 먹었다면 절반
export function rescaleNutrition(meal: MealRecord, people: number): MealRecord {
  const ratio = (meal.people ?? 1) / people;
  const { protein, carbs, fat, calories } = meal.nutrition;
  const result: MealRecord = {
    ...meal,
    nutrition: {
      protein: round1(protein * ratio),
      carbs: round1(carbs * ratio),
      fat: round1(fat * ratio),
      calories: Math.round(calories * ratio),
    },
  };
  if (meal.micros) {
    const scaled = { ...meal.micros };
    for (const key of Object.keys(scaled) as (keyof typeof scaled)[]) scaled[key] *= ratio;
    result.micros = roundMicros(scaled);
  }
  if (meal.aiFoods) result.aiFoods = meal.aiFoods.map((f) => ({ ...f, protein: round1(f.protein * ratio) }));
  return result;
}

export function applyMealEdit(meal: MealRecord, edit: MealEdit, now = new Date()): MealRecord {
  const changed = edit.people !== (meal.people ?? 1);
  return {
    ...(changed && edit.rescale ? rescaleNutrition(meal, edit.people) : meal),
    recordedAt: `${edit.date}T${edit.time}:00`,
    mealType: edit.mealType,
    people: edit.people,
    editedAt: now.toISOString(),
  };
}
