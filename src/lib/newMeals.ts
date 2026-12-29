// 환자가 QR로 입력했지만 원장님이 아직 열어 보지 않은 식단

import type { MealRecord, Patient } from './types';

export interface NewMealGroup {
  key: string;
  patient: Patient;
  date: string; // 먹은 날 (YYYY-MM-DD)
  lastAt: string; // 마지막으로 입력한 시각
  meals: MealRecord[];
}

// 환자와 먹은 날이 같은 식단을 한 줄로 묶음. 방금 들어온 것이 먼저
export function groupNewMeals(meals: MealRecord[], patients: Patient[]): NewMealGroup[] {
  const byId = new Map(patients.map((p) => [p.id, p]));
  const groups = new Map<string, NewMealGroup>();
  for (const meal of meals) {
    const patient = byId.get(meal.patientId);
    if (!meal.registeredAt || meal.seenAt || !patient) continue;
    const date = meal.recordedAt.slice(0, 10);
    const key = `${patient.id}|${date}`;
    const group = groups.get(key) ?? { key, patient, date, lastAt: meal.registeredAt, meals: [] };
    group.meals.push(meal);
    if (meal.registeredAt > group.lastAt) group.lastAt = meal.registeredAt;
    groups.set(key, group);
  }
  for (const group of groups.values()) group.meals.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  return [...groups.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}
