// 환자가 QR로 입력한 식단: 차트번호 찾기, 이름 가리기, 대시보드 묶기 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartDigits, findByChart, maskName } from '../src/lib/chartNumber.ts';
import { createDemoData, refreshDemoDates } from '../src/lib/demoDates.ts';
import { groupNewMeals } from '../src/lib/newMeals.ts';
import type { MealRecord } from '../src/lib/types.ts';

const { patients } = createDemoData('2026-12-29');

test('차트번호는 숫자만 비교하고, 둘 이상 맞으면 찾지 않는다', () => {
  assert.equal(chartDigits('CH-2026-001'), '2026001');
  assert.equal(findByChart(patients, '0417')?.id, 'P001');
  assert.equal(findByChart(patients, ''), null);
  assert.equal(findByChart(patients, '999'), null);
  assert.equal(findByChart([...patients, { ...patients[1], chartNumber: 'A-417' }], '417'), null);
});

test('이름은 일부를 가린다', () => {
  assert.deepEqual(['김민서', '이산', '남궁민수', '김'].map(maskName), ['김○서', '이○', '남○○수', '○']);
});

test('예시 환자의 차트번호는 서로 다른 1000 이하의 숫자이고, 옛 번호도 바뀐다', () => {
  const charts = patients.map((p) => Number(p.chartNumber));
  assert.ok(charts.every((n) => Number.isInteger(n) && n >= 1 && n <= 1000));
  assert.equal(new Set(charts).size, 8);
  const old = createDemoData('2026-12-28');
  old.patients[0].chartNumber = 'CH-2024-001';
  old.patients[1].chartNumber = '내가 바꾼 번호';
  const fixed = refreshDemoDates(old, '2026-12-29').patients;
  assert.equal(fixed[0].chartNumber, patients[0].chartNumber);
  assert.equal(fixed[1].chartNumber, '내가 바꾼 번호');
});

test('아직 열지 않은 환자 입력 식단만 환자와 날짜별로 묶는다', () => {
  const meal = (id: string, patch: Partial<MealRecord>): MealRecord => ({
    id, patientId: 'P001', recordedAt: '2026-12-29T12:00:00', mealType: '점심', foodName: '',
    nutrition: { protein: 1, carbs: 1, fat: 1, calories: 1 }, registeredAt: '2026-12-29T03:00:00Z', ...patch,
  });
  const groups = groupNewMeals([
    meal('a', {}),
    meal('b', { recordedAt: '2026-12-29T08:00:00' }),
    meal('c', { recordedAt: '2026-12-28T08:00:00' }),
    meal('d', { patientId: 'P002', registeredAt: '2026-12-29T04:00:00Z' }),
    meal('seen', { seenAt: '2026-12-29T05:00:00Z' }),
    meal('doctor', { registeredAt: undefined }),
    meal('gone', { patientId: 'none' }),
  ], patients);
  assert.deepEqual(groups.map((g) => [g.patient.id, g.meals.map((m) => m.id)]), [['P002', ['d']], ['P001', ['b', 'a']], ['P001', ['c']]]);
});
