// 환자가 보낸 식단 확인과 묶기 시험 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupByVisit, parseSubmission, type Submission } from '../src/lib/mealSubmission.ts';

const data = {
  recordedAt: '2026-12-29T12:00:00', mealType: '점심', foodName: '현미밥', imageUrl: 'data:image/jpeg;base64,/9j/AAAA',
  nutrition: { protein: 31, carbs: 74, fat: 14, calories: 560 }, aiFoods: [{ name: '현미밥', amount: '1공기', protein: 6 }], people: 2,
  micros: { fiber: 6, calcium: 180, iron: 3, magnesium: 90, sodium: 1450, vitaminC: 20, vitaminD: 8, vitaminB12: 5 },
};
const row = (patch: object = {}, id = 'a', visit = '12', at = '2026-12-29T03:00:00+00:00') =>
  parseSubmission({ id, visit_label: visit, created_at: at, data: { ...data, ...patch } });

test('제대로 된 식단은 그대로 읽는다', () => {
  const s = row()!;
  assert.equal(s.meal.nutrition.protein, 31);
  assert.equal(s.meal.people, 2);
  assert.deepEqual(s.meal.micros, data.micros);
  assert.equal(s.meal.imageUrl, data.imageUrl);
});

test('이상한 내용이 와도 화면이 깨지지 않는 값으로 바꾼다', () => {
  assert.equal(row({ mealType: '야식' }), null);
  assert.equal(row({ recordedAt: '<b>' }), null);
  const s = row({ imageUrl: 'https://evil.example/x.jpg', nutrition: 'x', aiFoods: [null, { name: 3 }], people: -1, foodName: {}, micros: { iron: 'x', calcium: 1e9 } })!;
  assert.equal(s.meal.imageUrl, undefined);
  assert.deepEqual(s.meal.nutrition, { protein: 0, carbs: 0, fat: 0, calories: 0 });
  assert.deepEqual(s.meal.aiFoods, [{ name: '', amount: '', protein: 0 }, { name: '', amount: '', protein: 0 }]);
  assert.equal(s.meal.people, 1);
  assert.equal(s.meal.micros?.iron, 0);
  assert.equal(s.meal.micros?.calcium, 0);
  assert.equal(row({ micros: undefined })!.meal.micros, undefined);
});

test('같은 접수번호라도 날이 다르면 다른 사람으로 묶는다', () => {
  const items = [
    row({}, 'a', '12', '2026-12-28T03:00:00+00:00'),
    row({}, 'b', '12', '2026-12-29T03:00:00+00:00'),
    row({}, 'c', '7', '2026-12-29T04:00:00+00:00'),
    row({}, 'd', '12', '2026-12-29T03:05:00+00:00'),
  ] as Submission[];
  assert.deepEqual(groupByVisit(items).map((g) => [g.visit, g.items.map((i) => i.id).sort()]), [
    ['7', ['c']], ['12', ['b', 'd']], ['12', ['a']],
  ]);
});
