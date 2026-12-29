// 체험 화면에서 저장한 식단. 서버로 보내지 않고 방문자의 브라우저에만 보관함

import type { MealRecord } from '../lib/types';

const KEY = 'meal_trial_records';

export function loadMeals(): MealRecord[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

// 저장 공간이 부족하거나 막혀 있으면 false
export function storeMeals(meals: MealRecord[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(meals));
    return true;
  } catch {
    return false;
  }
}
