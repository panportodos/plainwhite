// 대시보드 월별 단백질 추이 계산 시험 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOCK_INBODY_RECORDS, MOCK_PATIENTS } from '../src/lib/mockData.ts';
import { calculateProteinTrend } from '../src/lib/stats.ts';
import type { InbodyRecord, Patient, PatientStatus } from '../src/lib/types.ts';

const patient = (id: string, status: PatientStatus): Patient => ({ ...MOCK_PATIENTS[0], id, status });
const record = (patientId: string, testedAt: string, protein: number): InbodyRecord => ({
  ...MOCK_INBODY_RECORDS[0],
  id: `${patientId}-${testedAt}`,
  patientId,
  testedAt,
  protein,
});

test('예시 데이터의 월별 평균이 저장된 기록과 일치한다', () => {
  // 손으로 계산한 값. 예: 4월 복용군 = (9.8 + 7.0 + 6.5) / 3 = 7.8
  assert.deepEqual(
    calculateProteinTrend(MOCK_PATIENTS, MOCK_INBODY_RECORDS).map(d => [
      d.month, d.takingGroup, d.takingCount, d.nonTakingGroup, d.nonTakingCount,
    ]),
    [
      ['24.1월', null, 0, null, 0],
      ['24.2월', null, 0, null, 0],
      ['24.3월', 6.5, 1, null, 0],
      ['24.4월', 7.8, 3, 9.8, 1],
      ['24.5월', 8.4, 6, 9.3, 1],
      ['24.6월', 8.8, 6, 8.8, 1],
    ]
  );
});

test('중간에 검사가 없는 달은 비워 두고, 해가 바뀌어도 순서가 맞다', () => {
  const trend = calculateProteinTrend(
    [patient('A', '복용중')],
    [record('A', '2026-02-01', 9), record('A', '2025-11-30', 8)]
  );
  assert.deepEqual(trend.map(d => d.month), ['25.9월', '25.10월', '25.11월', '25.12월', '26.1월', '26.2월']);
  assert.deepEqual(trend.map(d => d.takingGroup), [null, null, 8, null, null, 9]);
});

test('한 달에 여러 번 검사하면 저장 순서와 상관없이 마지막 검사만 쓴다', () => {
  const trend = calculateProteinTrend(
    [patient('A', '복용중'), patient('B', '복용중')],
    [record('A', '2026-02-20', 10), record('A', '2026-02-03', 7), record('B', '2026-02-10', 8)]
  );
  assert.equal(trend.at(-1)?.takingGroup, 9);
  assert.equal(trend.at(-1)?.takingCount, 2);
});

test('잘못된 날짜·단백질 값과 목록에 없는 환자의 기록은 뺀다', () => {
  const trend = calculateProteinTrend(
    [patient('A', '중단')],
    [
      record('A', '2026-02-01', 9),
      record('A', '날짜 없음', 5),
      record('A', '2026-02-02', 0),
      record('A', '2026-02-03', NaN),
      record('없는환자', '2026-03-01', 5),
    ]
  );
  assert.equal(trend.at(-1)?.month, '26.2월');
  assert.equal(trend.at(-1)?.nonTakingGroup, 9);
  assert.equal(trend.at(-1)?.takingGroup, null);
});

test('기록이 하나도 없으면 빈 목록을 돌려준다', () => {
  assert.deepEqual(calculateProteinTrend([patient('A', '복용중')], []), []);
});
