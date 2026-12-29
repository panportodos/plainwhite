// 섭취 제안, 저장한 식단 고치기, 식단 달력 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDemoData, refreshDemoDates } from '../src/lib/demoDates.ts';
import { getDietByConstitution } from '../src/lib/dietByConstitution.ts';
import { adviseMeals, pickFoods } from '../src/lib/mealAdvice.ts';
import { addMonths, groupByDay, monthCells } from '../src/lib/mealCalendar.ts';
import { applyMealEdit } from '../src/lib/mealEdit.ts';
import type { MealRecord } from '../src/lib/types.ts';

const micros = { fiber: 10, calcium: 250, iron: 4, magnesium: 120, sodium: 600, vitaminC: 40, vitaminD: 4, vitaminB12: 1 };
const meal = (mealType: MealRecord['mealType'], patch: Partial<MealRecord> = {}): MealRecord => ({
  id: mealType, patientId: 'P', recordedAt: '2026-12-29T12:00:00', mealType, foodName: '',
  nutrition: { protein: 20, carbs: 75, fat: 12, calories: 490 }, micros, ...patch,
});
const day = [meal('아침'), meal('점심'), meal('저녁')];
const woman = { age: 45, gender: '여', weight: 60 } as const;

test('기준에 맞는 하루에는 제안이 없다', () => {
  const advice = adviseMeals(day, woman)!;
  assert.deepEqual([advice.more, advice.less, advice.notes], [[], [], []]);
  assert.deepEqual([advice.protein.target, advice.protein.level], [59, '충족']);
  assert.deepEqual(advice.shares.map((s) => [s.percent, s.level]), [[61, '적정'], [22, '적정']]);
  assert.equal(adviseMeals([], woman), null);
});

test('부족한 영양소는 더 챙길 것, 많은 나트륨과 지방은 줄일 것', () => {
  const heavy = meal('저녁', {
    nutrition: { protein: 5, carbs: 20, fat: 60, calories: 640 },
    micros: { ...micros, sodium: 3000, calcium: 0, vitaminC: 0 },
  });
  const advice = adviseMeals([meal('아침'), meal('점심'), heavy], { ...woman, weight: 70 })!;
  assert.deepEqual(advice.less.map((s) => s.key), ['fat', 'sodium']);
  assert.deepEqual(advice.more.map((s) => s.key), ['protein', 'carbs', 'calcium']);
});

test('기록이 모자라면 알려 주고, 비타민·미네랄 값이 빠진 날은 부족하다고 하지 않는다', () => {
  const advice = adviseMeals([meal('점심'), meal('점심', { micros: undefined })], woman)!;
  assert.match(advice.notes[0], /^아침, 저녁 기록이 없어/);
  assert.equal(advice.more.some((s) => s.key === 'calcium'), false);
  assert.equal(adviseMeals([meal('점심')], woman)!.more.some((s) => s.key === 'calcium'), true);
});

test('성별을 모르면 남녀 기준이 다른 영양소는 비교하지 않고, 미성년자는 단백질만 본다', () => {
  const low = [meal('아침', { micros: { ...micros, calcium: 0, vitaminD: 0 } })];
  const keys = adviseMeals(low, { ...woman, gender: '' })!.more.map((s) => s.key);
  assert.equal(keys.includes('calcium'), false);
  assert.equal(keys.includes('vitaminD'), true);
  const teen = adviseMeals(low, { ...woman, age: 15 })!;
  assert.deepEqual([teen.shares, teen.more.map((s) => s.key)], [[], ['protein']]);
});

test('체질 권장 음식이 앞에 오고 절제 음식은 빠진다', () => {
  assert.deepEqual(pickFoods('protein', getDietByConstitution('소음인')).slice(0, 2), [
    { name: '계란', fits: true }, { name: '닭고기', fits: true },
  ]);
  assert.equal(pickFoods('protein', { recommended: [], restricted: ['계란'] }).some((f) => f.name === '계란'), false);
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
  delete demo.meals[1].micros;
  const next = refreshDemoDates(demo, '2026-12-30').meals;
  assert.equal(next[0].recordedAt, '2026-12-20T08:00:00');
  assert.equal(next[1].recordedAt.slice(0, 10), '2026-12-30');
  assert.ok(next[1].micros);
});

test('달력 칸과 날짜별 묶음', () => {
  const cells = monthCells('2026-12'); // 12월 1일은 화요일
  assert.deepEqual([cells.length, cells.indexOf('2026-12-01'), cells.indexOf('2026-12-31')], [35, 2, 32]);
  assert.equal(monthCells('2028-02').filter(Boolean).length, 29);
  assert.deepEqual([addMonths('2026-12', 1), addMonths('2026-01', -1)], ['2027-01', '2025-12']);
  const days = groupByDay([meal('저녁', { recordedAt: '2026-12-29T18:00:00' }), meal('아침', { recordedAt: '2026-12-29T08:00:00' })]);
  assert.deepEqual(days.get('2026-12-29')!.map((m) => m.mealType), ['아침', '저녁']);
});
