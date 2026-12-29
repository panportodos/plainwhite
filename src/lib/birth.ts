// 생년월일과 나이

import type { Patient } from './types';

// 만 나이. 날짜는 모두 YYYY-MM-DD
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

// 실제로 있는 날짜이고 1900년부터 오늘 사이인지
export function isBirthDate(value: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > today) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const ageGender = (p: Patient) => [`${p.age}세`, p.gender].filter(Boolean).join(' · ');
