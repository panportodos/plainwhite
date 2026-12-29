// 인바디 종이에서 읽은 값을 확인하는 규칙
// 틀린 숫자나 다른 환자의 종이가 진료 기록에 들어가지 않도록, 종이의 숫자끼리 서로 맞는지 계산해 봄

import type { SheetReading } from '../../supabase/functions/inbody-photo/sheet';
import { ageOn, isBirthDate } from './birth.ts';
import type { Patient } from './types';

export const FIELDS = [
  { key: 'weight', label: '체중', unit: 'kg', min: 10, max: 300, required: true },
  { key: 'skeletalMuscle', label: '골격근량', unit: 'kg', min: 1, max: 100, required: true },
  { key: 'protein', label: '단백질', unit: 'kg', min: 0.5, max: 50, required: true },
  { key: 'bodyFat', label: '체지방량', unit: 'kg', min: 0.1, max: 200, required: true },
  { key: 'bodyFatPercent', label: '체지방률', unit: '%', min: 0.1, max: 90, required: true },
  { key: 'bmi', label: 'BMI', unit: '', min: 5, max: 100, required: true },
  { key: 'bodyWater', label: '체수분', unit: 'L', min: 1, max: 150, required: false },
  { key: 'bmr', label: '기초대사량', unit: 'kcal', min: 300, max: 6000, required: false },
  { key: 'visceralFat', label: '내장지방 레벨', unit: '', min: 1, max: 60, required: false },
  { key: 'score', label: '인바디 점수', unit: '점', min: 1, max: 150, required: false },
] as const;
export type FieldKey = (typeof FIELDS)[number]['key'];

export interface SheetForm {
  name: string;
  birthDate: string; // 숫자 8자리
  gender: '남' | '여' | '';
  height: string;
  testedAt: string; // YYYY-MM-DD
  values: Record<FieldKey, string>;
}
export type FormKey = FieldKey | Exclude<keyof SheetForm, 'values'>;
export type SheetErrors = Partial<Record<FormKey, string>>;

const text = (n: number | null) => (n === null ? '' : String(n));
export const dashed = (digits: string) => `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;

export function toForm(reading: SheetReading): SheetForm {
  return {
    name: reading.name ?? '',
    birthDate: reading.birthDate?.replaceAll('-', '') ?? '',
    gender: reading.gender ?? '',
    height: text(reading.height),
    testedAt: reading.testedAt ?? '',
    values: Object.fromEntries(FIELDS.map(({ key }) => [key, text(reading.values[key])])) as SheetForm['values'],
  };
}

// 저장할 수 없는 값
export function findErrors(form: SheetForm, today: string): SheetErrors {
  const errors: SheetErrors = {};
  if (!form.name.trim()) errors.name = '이름을 적어 주세요.';
  if (form.birthDate.length !== 8 || !isBirthDate(dashed(form.birthDate), today)) {
    errors.birthDate = '숫자 8자리로 적어 주세요.';
  }
  const height = Number(form.height);
  if (!(height >= 50 && height <= 250)) errors.height = '키를 확인해 주세요.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.testedAt) || form.testedAt < '2000-01-01' || form.testedAt > today) {
    errors.testedAt = '검사일을 확인해 주세요.';
  }
  for (const { key, min, max, required } of FIELDS) {
    const value = form.values[key].trim();
    if (!value && !required) continue;
    if (!value) errors[key] = '종이를 보고 적어 주세요.';
    else if (!(Number(value) >= min && Number(value) <= max)) errors[key] = '숫자를 확인해 주세요.';
  }
  return errors;
}

export interface SheetWarning {
  text: string;
  fields: FormKey[];
}

// 저장은 할 수 있지만 종이와 다시 비교해 볼 값
export function findWarnings(form: SheetForm, reading: SheetReading): SheetWarning[] {
  const v = Object.fromEntries(FIELDS.map(({ key }) => [key, Number(form.values[key])])) as Record<FieldKey, number>;
  const warnings: SheetWarning[] = [];
  const differ = (a: number, b: number, limit: number) => Math.abs(a - b) > limit;

  if (v.weight && v.bodyFat && v.bodyFatPercent && differ((v.bodyFat / v.weight) * 100, v.bodyFatPercent, 0.5)) {
    warnings.push({
      text: '체중, 체지방량, 체지방률이 서로 맞지 않습니다.',
      fields: ['weight', 'bodyFat', 'bodyFatPercent'],
    });
  }
  const height = Number(form.height);
  if (v.weight && v.bmi && height && differ(v.weight / (height / 100) ** 2, v.bmi, 0.4)) {
    warnings.push({ text: '키, 체중, BMI가 서로 맞지 않습니다.', fields: ['height', 'weight', 'bmi'] });
  }
  const { minerals } = reading.values;
  if (v.weight && v.bodyWater && v.protein && v.bodyFat && minerals &&
    differ(v.bodyWater + v.protein + minerals + v.bodyFat, v.weight, 0.5)) {
    warnings.push({
      text: '체수분, 단백질, 무기질, 체지방을 더한 값이 체중과 맞지 않습니다.',
      fields: ['bodyWater', 'protein', 'bodyFat', 'weight'],
    });
  }
  if (v.skeletalMuscle && v.weight && v.bodyFat && v.skeletalMuscle >= v.weight - v.bodyFat) {
    warnings.push({ text: '골격근량이 너무 큽니다.', fields: ['skeletalMuscle'] });
  }
  // 종이의 나이와 생년월일이 다르면 다른 환자의 종이일 수 있음 (세는나이로 찍는 기기가 있어 1살까지 허용)
  if (reading.age && form.birthDate.length === 8 && form.testedAt &&
    differ(ageOn(dashed(form.birthDate), form.testedAt), reading.age, 1)) {
    warnings.push({
      text: `종이의 나이(${reading.age}세)와 생년월일이 맞지 않습니다. 이 환자의 종이인지 확인해 주세요.`,
      fields: ['birthDate'],
    });
  }
  return warnings;
}

// 종이에 적힌 사람이 이 환자와 다른 점. 하나라도 있으면 다른 환자의 종이일 수 있음
export function findOtherPerson(reading: SheetReading, patient: Pick<Patient, 'name' | 'birthDate' | 'gender'>): string[] {
  const plain = (name: string) => name.replace(/\s/g, '');
  const found: string[] = [];
  if (reading.name && plain(reading.name) !== plain(patient.name)) found.push(`이름 ${reading.name}`);
  if (reading.birthDate && patient.birthDate && reading.birthDate !== patient.birthDate) {
    found.push(`생년월일 ${reading.birthDate}`);
  }
  if (reading.gender && patient.gender && reading.gender !== patient.gender) found.push(`성별 ${reading.gender}`);
  return found;
}
