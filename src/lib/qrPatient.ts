// 환자가 QR로 적은 정보로 기존 환자를 찾거나 새 환자를 만듦 (예시 계정용)
// 실제 한의원은 서버가 같은 일을 함: supabase/migrations/20261229070000_meal_intake.sql

import { ageOn } from './birth.ts';
import type { Patient } from './types';

export interface Person {
  name: string;
  birthDate: string; // YYYY-MM-DD
  height: number;
  weight: number;
}

const plain = (name: string) => name.replace(/\s/g, '');

export const findPerson = (patients: Patient[], person: Person) =>
  patients.find((p) => p.birthDate === person.birthDate && plain(p.name) === plain(person.name));

// 성별과 체질은 원장님이 진료하면서 정함
export function createQrPatient(person: Person, today: string): Patient {
  return {
    id: `P-${crypto.randomUUID()}`,
    name: person.name.trim(),
    birthDate: person.birthDate,
    age: ageOn(person.birthDate, today),
    gender: '',
    chartNumber: '',
    height: person.height,
    weight: person.weight,
    bmi: Math.round((person.weight / (person.height / 100) ** 2) * 10) / 10,
    constitution: '',
    productName: '',
    adherenceRate: 0,
    takingDays: 0,
    status: '신규',
    dietPattern: { animalProtein: 0, plantProtein: 0, carbs: 0, fat: 0 },
    latestBia: { skeletalMuscle: 0, bodyFat: 0, bodyFatPercent: 0, bmr: 0, bodyWater: 0, visceralFat: 0 },
    proteinChange: 0,
    lastTestDate: '',
    registeredAt: today,
    registeredBy: 'qr',
  };
}
