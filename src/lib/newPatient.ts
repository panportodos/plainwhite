// 신규 환자 등록: 입력값 검사와 환자 데이터 만들기

import type { Constitution, Patient } from './types';
import { CONSTITUTION_MAP } from './constants';
import { MOCK_PATIENTS } from './mockData';

export interface NewPatientForm {
  name: string;
  chartNumber: string;
  gender: '남' | '여' | '';
  age: string;
  constitution: Constitution | '';
  height: string;
  weight: string;
}

export type NewPatientErrors = Partial<Record<keyof NewPatientForm, string>>;

// 오늘 날짜 (사용자 시간대 기준 YYYY-MM-DD). toISOString은 한국 오전 9시 전에 어제 날짜가 됨
function localToday(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function maxNumber(values: string[], pattern: RegExp): number {
  return values.reduce((max, value) => {
    const match = value.match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
}

// 다음 차트번호 추천 (예: CH-2026-001)
export function suggestChartNumber(patients: Patient[]): string {
  const year = new Date().getFullYear();
  const last = maxNumber(patients.map((p) => p.chartNumber), new RegExp(`^CH-${year}-(\\d+)$`));
  return `CH-${year}-${String(last + 1).padStart(3, '0')}`;
}

export function validateNewPatient(form: NewPatientForm, patients: Patient[]): NewPatientErrors {
  const errors: NewPatientErrors = {};
  const chartNumber = form.chartNumber.trim();
  const age = Number(form.age);
  const height = Number(form.height);
  const weight = Number(form.weight);

  if (!form.name.trim()) errors.name = '이름을 입력해 주세요.';
  if (!chartNumber) errors.chartNumber = '차트번호를 입력해 주세요.';
  else if (patients.some((p) => p.chartNumber === chartNumber)) errors.chartNumber = '이미 쓰고 있는 차트번호입니다.';
  if (!form.gender) errors.gender = '성별을 선택해 주세요.';
  if (!form.age || !Number.isInteger(age) || age < 1 || age > 120) errors.age = '나이를 1~120 사이의 숫자로 입력해 주세요.';
  if (!form.constitution) errors.constitution = '체질을 선택해 주세요.';
  if (!form.height || !(height >= 50 && height <= 250)) errors.height = '키를 50~250cm 사이로 입력해 주세요.';
  if (!form.weight || !(weight >= 10 && weight <= 300)) errors.weight = '체중을 10~300kg 사이로 입력해 주세요.';

  return errors;
}

// 검사를 통과한 입력값으로 환자 데이터를 만듦. 아직 측정하지 않은 값은 0, 검사일은 빈 값
export function createPatient(form: NewPatientForm, patients: Patient[]): Patient {
  const constitution = form.constitution as Constitution;
  const height = Number(form.height);
  const weight = Number(form.weight);
  // P001~P008은 예시 환자 번호라서, 환자가 한 명도 없어도 P009부터 시작
  const nextId = Math.max(maxNumber(patients.map((p) => p.id), /^P(\d+)$/), MOCK_PATIENTS.length) + 1;

  return {
    id: `P${String(nextId).padStart(3, '0')}`,
    name: form.name.trim(),
    age: Number(form.age),
    gender: form.gender as Patient['gender'],
    chartNumber: form.chartNumber.trim(),
    height,
    weight,
    bmi: Math.round((weight / (height / 100) ** 2) * 10) / 10,
    constitution,
    productName: CONSTITUTION_MAP[constitution].productName,
    adherenceRate: 0,
    takingDays: 0,
    status: '신규',
    dietPattern: { animalProtein: 0, plantProtein: 0, carbs: 0, fat: 0 },
    latestBia: { skeletalMuscle: 0, bodyFat: 0, bodyFatPercent: 0, bmr: 0, bodyWater: 0, visceralFat: 0 },
    proteinChange: 0,
    lastTestDate: '',
    registeredAt: localToday(),
  };
}

// 복용 순응도 기록이 있는지 (방금 등록한 환자의 0은 "0%"가 아니라 "아직 없음")
export function hasAdherenceRecord(patient: Patient): boolean {
  return patient.adherenceRate > 0 || patient.takingDays > 0;
}

// 식이 패턴 기록이 있는지
export function hasDietPattern(patient: Patient): boolean {
  return Object.values(patient.dietPattern).some((value) => value > 0);
}
