// 대시보드 환자 목록 계산 시험 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCareList, getLowProtein, getMostImproved, getProteinTarget, todayString } from '../src/lib/careList.ts';
import { MOCK_INBODY_RECORDS, MOCK_MEAL_RECORDS, MOCK_PATIENTS } from '../src/lib/mockData.ts';
import type { InbodyRecord, MealRecord, Patient, PatientStatus } from '../src/lib/types.ts';

const patient = (id: string, status: PatientStatus = '복용중'): Patient => ({ ...MOCK_PATIENTS[0], id, status });
const test1 = (patientId: string, testedAt: string, skeletalMuscle: number): InbodyRecord => ({
  ...MOCK_INBODY_RECORDS[0], id: `${patientId}-${testedAt}-${skeletalMuscle}`, patientId, testedAt, skeletalMuscle,
});
const meal = (patientId: string, recordedAt: string, protein: number): MealRecord => ({
  ...MOCK_MEAL_RECORDS[0], id: `${patientId}-${recordedAt}`, patientId, recordedAt,
  nutrition: { protein, carbs: 0, fat: 0, calories: 0 },
});

test('챙길 환자: 예시 데이터에서 근육량이 준 환자만, 중단 환자는 빠진다', () => {
  const list = getCareList(MOCK_PATIENTS, MOCK_INBODY_RECORDS, '2024-06-17');
  assert.deepEqual(list.map((i) => [i.patient.id, i.muscleLoss, i.needsTest]), [['P006', 0.3, false]]);
});

test('챙길 환자: 검사 후 29일은 빠지고 30일부터 들어간다', () => {
  const records = [test1('A', '2026-03-02', 30)];
  assert.equal(getCareList([patient('A')], records, '2026-03-31').length, 0);
  assert.equal(getCareList([patient('A')], records, '2026-04-01')[0].daysSinceTest, 30);
});

test('챙길 환자: 많이 준 순, 기록 없음, 오래된 순으로 나온다', () => {
  const list = getCareList(
    ['old', 'none', 'small', 'big', 'ok'].map((id) => patient(id)),
    [
      test1('old', '2026-01-01', 30),
      test1('small', '2026-05-30', 29.9), test1('small', '2026-05-01', 30), // 저장 순서가 뒤바뀐 경우
      test1('big', '2026-05-01', 30), test1('big', '2026-05-30', 28.5),
      test1('ok', '2026-05-01', 30), test1('ok', '2026-05-30', 30),
    ],
    '2026-06-01'
  );
  assert.deepEqual(list.map((i) => [i.patient.id, i.muscleLoss]), [
    ['big', 1.5], ['small', 0.1], ['none', null], ['old', null],
  ]);
});

test('좋아진 환자: 첫 검사와 최근 검사를 비교해 많이 늘어난 순', () => {
  const list = getMostImproved(MOCK_PATIENTS, MOCK_INBODY_RECORDS);
  assert.deepEqual(list.slice(0, 3).map((i) => [i.patient.id, i.gain, i.days]), [
    ['P003', 1.6, 80], ['P001', 1.4, 56], ['P002', 0.7, 42],
  ]);
  assert.ok(!list.some((i) => ['P006', 'P008'].includes(i.patient.id))); // 줄어든 환자
});

test('좋아진 환자: 검사가 한 번이거나 같은 날뿐이면 빠진다', () => {
  const records = [test1('A', '2026-01-01', 30), test1('B', '2026-01-01', 30), test1('B', '2026-01-01', 33)];
  assert.deepEqual(getMostImproved([patient('A'), patient('B')], records), []);
});

test('섭취 부족: 예시 데이터에서 목표의 80% 미만인 환자만 낮은 순으로', () => {
  assert.equal(getProteinTarget(MOCK_PATIENTS[0]), 114); // 78kg × 1.2 + 20
  const list = getLowProtein(MOCK_PATIENTS, MOCK_MEAL_RECORDS);
  assert.deepEqual(list.map((i) => [i.patient.id, i.perDay, i.target, i.percent]), [
    ['P002', 48, 102, 47], ['P004', 60, 104, 58], ['P003', 59, 88, 67],
  ]);
});

test('섭취 부족: 최근 기록한 7일만 쓰고, 기록 없는 환자와 중단 환자는 빠진다', () => {
  const meals = [
    meal('A', '2026-01-01T08:00:00', 500), // 8번째 이전 날은 계산하지 않음
    ...[2, 3, 4, 5, 6, 7, 8].map((d) => meal('A', `2026-01-0${d}T08:00:00`, 50)),
    meal('stopped', '2026-01-08T08:00:00', 10),
  ];
  const list = getLowProtein([patient('A'), patient('none'), patient('stopped', '중단')], meals);
  assert.deepEqual(list.map((i) => [i.patient.id, i.perDay, i.dayCount]), [['A', 50, 7]]);
});

test('오늘 날짜는 기기 시간 기준', () => {
  assert.equal(todayString(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});
