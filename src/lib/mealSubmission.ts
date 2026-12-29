// 환자가 보낸 식단 한 건. 로그인하지 않은 사람이 보낸 내용이므로 모양을 확인하고 씀

import { MICRO_KEYS, type Micros } from '../../supabase/functions/meal-photo/analysis.ts';
import type { MealRecord } from './types';

export interface Submission {
  id: string;
  visit: string; // 접수번호
  receivedAt: string;
  meal: Omit<MealRecord, 'id' | 'patientId'>;
}

const MEAL_TYPES = ['아침', '점심', '저녁', '간식'] as const;

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
const amount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 20_000 ? value : 0;
const object = (value: unknown) =>
  (value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, unknown>;

// 식단으로 볼 수 없는 내용이면 null
export function parseSubmission(row: {
  id: unknown;
  visit_label: unknown;
  created_at: unknown;
  data: unknown;
}): Submission | null {
  const data = object(row.data);
  const mealType = MEAL_TYPES.find((t) => t === data.mealType);
  const recordedAt = text(data.recordedAt, 19);
  if (!mealType || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(recordedAt)) return null;
  const image = typeof data.imageUrl === 'string' ? data.imageUrl : '';
  const nutrition = object(data.nutrition);
  const people = amount(data.people);
  const micros = object(data.micros);
  return {
    id: String(row.id),
    visit: text(row.visit_label, 20),
    receivedAt: String(row.created_at),
    meal: {
      recordedAt,
      mealType,
      foodName: text(data.foodName, 200),
      imageUrl: /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image) ? image : undefined,
      nutrition: {
        protein: amount(nutrition.protein),
        carbs: amount(nutrition.carbs),
        fat: amount(nutrition.fat),
        calories: amount(nutrition.calories),
      },
      micros: data.micros
        ? (Object.fromEntries(MICRO_KEYS.map((key) => [key, amount(micros[key])])) as Micros)
        : undefined,
      source: 'ai-photo',
      aiFoods: (Array.isArray(data.aiFoods) ? data.aiFoods : []).slice(0, 40).map((f) => {
        const food = object(f);
        return { name: text(food.name, 60), amount: text(food.amount, 60), protein: amount(food.protein) };
      }),
      people: people >= 1 ? Math.round(people) : 1,
    },
  };
}

export interface VisitGroup {
  key: string;
  visit: string;
  day: string; // 받은 날 (YYYY-MM-DD, 이 컴퓨터 시각 기준)
  lastAt: string;
  items: Submission[];
}

function localDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 접수번호는 날마다 다시 쓰이므로 받은 날과 번호가 모두 같아야 한 사람으로 묶음. 최근에 온 사람이 먼저
export function groupByVisit(items: Submission[]): VisitGroup[] {
  const groups = new Map<string, VisitGroup>();
  for (const item of [...items].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))) {
    const day = localDay(item.receivedAt);
    const key = `${day}|${item.visit}`;
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { key, visit: item.visit, day, lastAt: item.receivedAt, items: [item] });
  }
  for (const group of groups.values()) group.items.sort((a, b) => a.meal.recordedAt.localeCompare(b.meal.recordedAt));
  return [...groups.values()];
}
