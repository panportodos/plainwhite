// 저장한 식단 고치기 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDemoData, refreshDemoDates } from '../src/lib/demoDates.ts';
import { applyMealEdit } from '../src/lib/mealEdit.ts';
import type { MealRecord } from '../src/lib/types.ts';

const micros = { fiber: 10, calcium: 250, iron: 4, magnesium: 120, sodium: 600, vitaminC: 40, vitaminD: 4, vitaminB12: 1 };
const meal = (mealType: MealRecord['mealType'], patch: Partial<MealRecord> = {}): MealRecord => ({
  id: mealType, patientId: 'P', recordedAt: '2026-12-29T12:00:00', mealType, foodName: '',
  nutrition: { protein: 20, carbs: 75, fat: 12, calories: 490 }, micros, ...patch,
});

test('날짜, 시간, 끼니, 인원을 고치면 영양소도 인원에 맞춰 나뉜다', () => {
  const edit = { date: '2026-12-27', time: '18:30', mealType: '저녁', people: 2, rescale: true } as const;
  const before = meal('점심', { aiFoods: [{ name: '두부', amount: '1모', protein: 20 }], imageUrl: 'data:x' });
  const after = applyMealEdit(before, edit);
  assert.deepEqual([after.recordedAt, after.mealType, after.people], ['2026-12-27T18:30:00', '저녁', 2]);
  assert.deepEqual(after.nutrition, { protein: 10, carbs: 37.5, fat: 6, calories: 245 });
  assert.deepEqual([after.micros!.calcium, after.micros!.vitaminB12, after.aiFoods![0].protein], [125, 0.5, 10]);
  assert.deepEqual([after.id, after.imageUrl], [before.id, 'data:x']);
  assert.deepEqual(applyMealEdit(before, { ...edit, rescale: false }).nutrition, before.nutrition);
  assert.deepEqual(applyMealEdit(after, { ...edit, people: 1 }).nutrition, before.nutrition);
});

test('날짜를 고친 예시 식단은 다음에 열어도 되돌아가지 않는다', () => {
  const demo = createDemoData('2026-12-29');
  demo.meals[0] = applyMealEdit(demo.meals[0], { date: '2026-12-20', time: '08:00', mealType: '아침', people: 1, rescale: true });
  const next = refreshDemoDates(demo, '2026-12-30').meals;
  assert.equal(next[0].recordedAt, '2026-12-20T08:00:00');
  assert.equal(next[1].recordedAt.slice(0, 10), '2026-12-30');
});
