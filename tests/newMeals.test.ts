// 환자가 QR로 입력한 식단: 환자 찾기, 단백질 권고, 대시보드 묶기 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageOn, isBirthDate } from '../src/lib/birth.ts';
import { getCareList, getNewPatients } from '../src/lib/careList.ts';
import { createDemoData, refreshDemoDates } from '../src/lib/demoDates.ts';
import { groupNewMeals } from '../src/lib/newMeals.ts';
import { adviseProtein, proteinLevel } from '../src/lib/proteinAdvice.ts';
import { createQrPatient, findPerson } from '../src/lib/qrPatient.ts';
import type { MealRecord } from '../src/lib/types.ts';

const TODAY = '2026-12-29';
const { patients } = createDemoData(TODAY);
const meal = (id: string, patch: Partial<MealRecord> = {}, protein = 18): MealRecord => ({
  id, patientId: 'P001', recordedAt: '2026-12-29T12:00:00', mealType: '점심', foodName: '',
  nutrition: { protein, carbs: 1, fat: 1, calories: 1 }, registeredAt: '2026-12-29T03:00:00Z', ...patch,
});

test('생년월일과 만 나이', () => {
  assert.equal(ageOn('1951-12-29', TODAY), 75);
  assert.equal(ageOn('1951-12-30', TODAY), 74);
  assert.equal(isBirthDate('1951-02-29', TODAY), false);
  assert.equal(isBirthDate('1952-02-29', TODAY), true);
  assert.equal(isBirthDate('2027-01-01', TODAY), false);
});

test('이름과 생년월일이 모두 같아야 같은 환자로 본다', () => {
  const person = { name: '김 민서', birthDate: '1981-03-14', height: 170, weight: 70 };
  assert.equal(findPerson(patients, person)?.id, 'P001');
  assert.equal(findPerson(patients, { ...person, birthDate: '1981-03-15' }), undefined);
  assert.equal(findPerson(patients, { ...person, name: '김민수' }), undefined);
});

test('예시 환자의 생년월일은 화면의 나이와 맞고, 전에 저장된 예시 환자에게도 채워진다', () => {
  for (const p of patients) assert.equal(ageOn(p.birthDate!, TODAY), p.age);
  const old = createDemoData('2026-12-28');
  delete old.patients[0].birthDate;
  assert.equal(refreshDemoDates(old, TODAY).patients[0].birthDate, '1981-03-14');
});

test('QR로 등록만 한 환자는 체질을 정하기 전까지 오늘 챙길 환자에 넣지 않는다', () => {
  const fresh = createQrPatient({ name: '홍길동', birthDate: '1951-03-15', height: 160, weight: 50 }, TODAY);
  assert.equal(fresh.age, 75);
  assert.equal(getCareList([fresh], [], TODAY).length, 0);
  assert.equal(getCareList([{ ...fresh, constitution: '태음인' }], [], TODAY).length, 1);
});

test('신규 환자: 최근 7일에 등록했거나 체질을 아직 정하지 않은 환자, 최근 등록순', () => {
  const at = (id: string, registeredAt: string, patch = {}) => ({ ...patients[0], id, registeredAt, ...patch });
  const list = [
    at('8일 전', '2026-12-21'),
    at('6일 전', '2026-12-23'),
    at('오래된 QR', '2026-11-01', { registeredBy: 'qr', constitution: '' }),
    at('오래된 QR 진료함', '2026-11-01', { registeredBy: 'qr' }),
    at('오늘 1', TODAY),
    at('오늘 2', TODAY),
  ];
  assert.deepEqual(getNewPatients(list, TODAY).map((p) => p.id), ['오늘 2', '오늘 1', '6일 전', '오래된 QR']);
});

test('나이별 하루 단백질 기준', () => {
  const perKg = (age: number) => adviseProtein(50, age, []).perKg;
  assert.deepEqual([14, 18, 19, 49, 50, 64, 65, 90].map(perKg), [1.18, 1.18, 0.98, 0.98, 0.92, 0.92, 1, 1]);
  assert.deepEqual([0, 1, 5, 6, 11, 12].map(perKg), [1.82, 1.67, 1.67, 1.46, 1.46, 1.18]);
});

test('그래프: 필요량의 80%부터 보통, 100%부터 충족이고 세 구간의 너비가 같다', () => {
  const at = (perDay: number) => {
    const { level, length } = proteinLevel(perDay, 50);
    return [level, Math.round(length * 300)];
  };
  assert.deepEqual([0, 20, 39, 40, 45, 49, 50, 75, 200].map(at), [
    ['부족', 0], ['부족', 50], ['부족', 98], ['보통', 100], ['보통', 150], ['보통', 190], ['충족', 200], ['충족', 300], ['충족', 300],
  ]);
});

test('부족한 단백질과 동글단백 포수', () => {
  // 65세 이상 60kg → 60g. 한 끼 14g씩 세 끼면 42g → 18g 부족 → 2포
  const at = (protein: number, age = 75) => adviseProtein(60, age, [meal('a', {}, protein)]);
  assert.deepEqual(at(14), { perKg: 1, target: 60, perDay: 42, shortage: 18, packs: 2 });
  assert.equal(at(5).packs, 2); // 많이 부족해도 하루 2포까지
  assert.deepEqual([at(17.5).shortage, at(17.5).packs], [7, 1]);
  assert.deepEqual([at(19).shortage, at(19).packs], [3, 0]);
  assert.deepEqual([at(40).shortage, at(40).packs], [0, 0]);
  // 미성년자는 부족해도 동글단백을 권하지 않음
  assert.deepEqual([at(14, 16).shortage, at(14, 16).packs], [29, 0]);
  // 같은 끼니를 두 장 찍으면 한 끼로, 간식은 하루에 한 번 더함
  const two = [meal('a', {}, 10), meal('b', {}, 8), meal('c', { mealType: '간식', recordedAt: '2026-12-29T15:00:00' }, 6)];
  assert.equal(adviseProtein(60, 75, two).perDay, 60);
  assert.equal(adviseProtein(60, 75, [two[2]]).perDay, null);
});

test('아직 열지 않은 환자 입력 식단만 환자와 날짜별로 묶는다', () => {
  const groups = groupNewMeals([
    meal('a'),
    meal('b', { recordedAt: '2026-12-29T08:00:00' }),
    meal('c', { recordedAt: '2026-12-28T08:00:00' }),
    meal('d', { patientId: 'P002', registeredAt: '2026-12-29T04:00:00Z' }),
    meal('seen', { seenAt: '2026-12-29T05:00:00Z' }),
    meal('doctor', { registeredAt: undefined }),
    meal('gone', { patientId: 'none' }),
  ], patients);
  assert.deepEqual(groups.map((g) => [g.patient.id, g.meals.map((m) => m.id)]), [['P002', ['d']], ['P001', ['b', 'a']], ['P001', ['c']]]);
});
