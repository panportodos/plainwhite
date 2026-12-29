// 예시 환자의 날짜 옮기기 시험 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCareList } from '../src/lib/careList.ts';
import { createDemoData, refreshDemoDates } from '../src/lib/demoDates.ts';
import { MOCK_INBODY_RECORDS, MOCK_MEAL_RECORDS, MOCK_PATIENTS, MOCK_SCHEDULE } from '../src/lib/mockData.ts';

const TODAY = '2026-12-29';

test('식단과 일정은 오늘, 검사는 최근 날짜가 되고 미래 검사는 없다', () => {
  const demo = createDemoData(TODAY);
  assert.ok(demo.meals.every((m) => m.recordedAt.startsWith(TODAY)));
  assert.equal(demo.schedule[0].scheduledAt, '2026-12-29T11:30:00');
  assert.ok(demo.inbody.every((r) => r.testedAt <= TODAY));
  assert.equal(demo.inbody.find((r) => r.id === 'IB001-3')?.testedAt, '2026-12-22'); // 7일 전
  for (const p of demo.patients) {
    const latest = demo.inbody.filter((r) => r.patientId === p.id).at(-1);
    assert.equal(p.lastTestDate, latest?.testedAt);
  }
});

test('챙길 환자에는 근육량이 준 환자와 재검사할 환자만 나온다', () => {
  const demo = createDemoData(TODAY);
  assert.deepEqual(
    getCareList(demo.patients, demo.inbody, TODAY).map((i) => [i.patient.id, i.daysSinceTest]),
    [['P006', 2], ['P005', 41], ['P002', 35]]
  );
});

test('2024년 날짜로 저장된 예시 기록도 새로 맞추고, 직접 넣은 기록과 고친 내용은 지킨다', () => {
  const added = { ...MOCK_INBODY_RECORDS[0], id: 'mine', patientId: 'P002', testedAt: '2026-12-28' };
  const saved = {
    patients: [{ ...MOCK_PATIENTS[0], name: '고친이름' }, MOCK_PATIENTS[1], { ...MOCK_PATIENTS[0], id: 'new' }],
    inbody: [...MOCK_INBODY_RECORDS, added],
    meals: MOCK_MEAL_RECORDS,
    schedule: MOCK_SCHEDULE,
  };
  const result = refreshDemoDates(saved, TODAY);
  assert.equal(result.patients[0].name, '고친이름');
  assert.equal(result.patients[0].lastTestDate, '2026-12-22');
  assert.equal(result.patients[1].lastTestDate, '2026-12-28');
  assert.deepEqual(result.patients[2], saved.patients[2]); // 새로 등록한 환자는 그대로
  assert.deepEqual(result.inbody.at(-1), added);
  assert.deepEqual(result.inbody.slice(0, -1), createDemoData(TODAY).inbody);
  assert.deepEqual(refreshDemoDates(result, TODAY), result); // 여러 번 해도 같음
});
