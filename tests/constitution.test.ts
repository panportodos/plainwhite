// 체질 '선택 안함' (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCareList, getNewPatients, needsConstitution } from '../src/lib/careList.ts';
import { NO_CONSTITUTION, constitutionFields } from '../src/lib/constants.ts';
import { createDemoData } from '../src/lib/demoDates.ts';
import { createPatient, validateNewPatient, type NewPatientForm } from '../src/lib/newPatient.ts';
import { predictMuscleGain } from '../src/lib/prediction.ts';
import { createQrPatient } from '../src/lib/qrPatient.ts';

const TODAY = '2026-12-29';
const form: NewPatientForm = {
  name: '홍길동', chartNumber: 'CH-1', gender: '남', birthDate: '1960-03-15', constitution: '', height: '170', weight: '65',
};

test('신규 등록: 체질을 고르지 않으면 막고, 선택 안함을 고르면 등록된다', () => {
  assert.ok(validateNewPatient(form, []).constitution);
  const skipped = { ...form, constitution: NO_CONSTITUTION } as const;
  assert.deepEqual(validateNewPatient(skipped, []), {});
  const patient = createPatient(skipped);
  assert.equal(patient.constitution, '');
  assert.equal(patient.productName, '');
  assert.equal(createPatient({ ...form, constitution: '태음인' }).productName, '단백환 지');
});

test('QR 환자를 선택 안함으로 저장하면 체질 입력을 다시 요구하지 않고, 챙길 환자에 들어간다', () => {
  const fresh = createQrPatient({ name: '홍길동', birthDate: '1951-03-15', height: 160, weight: 50 }, '2026-11-01');
  const saved = { ...fresh, ...constitutionFields(NO_CONSTITUTION) };
  assert.equal(needsConstitution(fresh), true);
  assert.equal(needsConstitution(saved), false);
  assert.equal(getNewPatients([saved], TODAY).length, 0);
  assert.equal(getCareList([saved], [], TODAY).length, 1);
});

test('근육량 예측: 체질을 정하지 않은 환자끼리 같은 체질로 세지 않는다', () => {
  const { patients, inbody } = createDemoData(TODAY);
  const blank = patients.map((p) => ({ ...p, ...constitutionFields(NO_CONSTITUTION) }));
  const result = predictMuscleGain(blank[0], blank, inbody);
  assert.ok(result && result.cohortSize > 0);
  assert.equal(result.sameConstitutionSize, 0);
  assert.equal(result.factors[0].value, '미정');
});
