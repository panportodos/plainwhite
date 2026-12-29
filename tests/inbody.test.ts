// 인바디 종이 확인 규칙과 대시보드 목록 시험 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDemoData } from '../src/lib/demoDates.ts';
import { findErrors, findOtherPerson, findWarnings, toForm } from '../src/lib/inbodySheet.ts';
import { withLatestInbody } from '../src/lib/latestInbody.ts';
import { getNewInbody } from '../src/lib/newInbody.ts';

const TODAY = '2026-12-29';
const reading = {
  isSheet: true, name: '홍길동', birthDate: null, age: 45, gender: '남' as const, height: 175, testedAt: TODAY,
  values: {
    weight: 78, skeletalMuscle: 31.4, protein: 11.1, bodyFat: 22.5, bodyFatPercent: 28.8, bmi: 25.5,
    bodyWater: 40.6, minerals: 3.8, bmr: 1569, visceralFat: 9, score: 72,
  },
};
const form = { ...toForm(reading), birthDate: '19810314' };

test('맞게 읽은 종이는 오류도 주의도 없다', () => {
  assert.deepEqual(findErrors(form, TODAY), {});
  assert.deepEqual(findWarnings(form, reading), []);
});

test('읽지 못한 필수 값과 생년월일은 막고, 종이에 없을 수 있는 값은 통과한다', () => {
  const missing = toForm({ ...reading, values: { ...reading.values, protein: null, visceralFat: null } });
  assert.deepEqual(Object.keys(findErrors(missing, TODAY)), ['birthDate', 'protein']);
  assert.ok(findErrors({ ...form, testedAt: '2026-12-30' }, TODAY).testedAt);
});

test('숫자를 잘못 읽거나 다른 환자의 종이면 주의가 나온다', () => {
  const wrong = (key: string, value: string) =>
    findWarnings({ ...form, values: { ...form.values, [key]: value } }, reading).flatMap((w) => w.fields);
  assert.ok(wrong('weight', '73').includes('weight'));
  assert.ok(wrong('bodyFat', '25.5').includes('bodyFat'));
  assert.ok(wrong('protein', '17.1').includes('protein'));
  assert.ok(wrong('skeletalMuscle', '81.4').includes('skeletalMuscle'));
  assert.deepEqual(findWarnings({ ...form, birthDate: '19510314' }, reading).map((w) => w.fields), [['birthDate']]);
});

test('새로 올린 검사만 직전 검사와 함께 나오고, 환자의 최신 값이 바뀐다', () => {
  const { patients, inbody } = createDemoData(TODAY);
  const last = inbody.filter((r) => r.patientId === 'P001').at(-1)!;
  const added = { ...last, id: 'new', testedAt: TODAY, protein: last.protein + 0.4, weight: 77, registeredAt: `${TODAY}T01:00:00Z` };
  const items = getNewInbody([...inbody, added], patients);
  assert.deepEqual(items.map((i) => [i.record.id, i.previous?.id]), [['new', last.id]]);
  assert.equal(getNewInbody([...inbody, { ...added, seenAt: 'x' }], patients).length, 0);

  const patient = withLatestInbody(patients[0], [last, added]);
  assert.deepEqual([patient.weight, patient.proteinChange, patient.lastTestDate], [77, 0.4, TODAY]);
  assert.equal(withLatestInbody(patients[0], []), patients[0]);
});

test('종이의 이름, 생년월일, 성별이 환자와 다르면 알려 준다', () => {
  const patient = { name: '홍 길동', birthDate: '1981-03-14', gender: '남' as const };
  assert.deepEqual(findOtherPerson(reading, patient), []);
  assert.deepEqual(findOtherPerson({ ...reading, name: null, gender: null }, patient), []);
  assert.deepEqual(findOtherPerson({ ...reading, name: '김영희', birthDate: '1951-03-14', gender: '여' as never }, patient), [
    '이름 김영희', '생년월일 1951-03-14', '성별 여',
  ]);
});
