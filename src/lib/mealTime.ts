// 식사 사진의 날짜와 끼니

import type { MealRecord } from './types';

export type MealType = MealRecord['mealType'];
export const MEAL_TYPES: MealType[] = ['아침', '점심', '저녁', '간식'];
export const MEAL_HOUR: Record<MealType, string> = { 아침: '08', 점심: '12', 저녁: '18', 간식: '15' };

export const mealDateTime = (date: string, mealType: MealType) => `${date}T${MEAL_HOUR[mealType]}:00:00`;

// 브라우저 기준 날짜 (YYYY-MM-DD)
export function toLocalDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// 사진 파일의 시각으로 끼니를 짐작 (나중에 직접 바꿀 수 있음)
export function guessMealType(d: Date): MealType {
  const h = d.getHours();
  if (h >= 5 && h < 10) return '아침';
  if (h >= 11 && h < 15) return '점심';
  if (h >= 17 && h < 21) return '저녁';
  return '간식';
}

export function monthDay(date: string): string {
  const [, month, day] = date.slice(0, 10).split('-').map(Number);
  return `${month}월 ${day}일`;
}
