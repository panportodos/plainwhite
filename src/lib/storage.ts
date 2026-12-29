// 환자 기록 읽기와 쓰기

import { isDemoAccount } from './auth';
// 아래 코드의 localStorage는 '로그인한 한의원의 저장소'를 뜻함 (기록은 서버에 저장됨)
import { clinicStorage as localStorage } from './clinicStorage';
import type { Patient, InbodyRecord, MealRecord, ScheduleItem } from './types';
import { DEFAULT_ENGAGEMENT_SETTINGS, type EngagementSettings } from './engagement';
import { ageOn } from './birth';
import { todayString } from './careList';
import { createDemoData, refreshDemoDates } from './demoDates';
import { withLatestInbody } from './latestInbody';

const STORAGE_KEYS = {
  PATIENTS: 'dambaek_patients',
  INBODY: 'dambaek_inbody',
  MEALS: 'dambaek_meals',
  SCHEDULE: 'dambaek_schedule',
} as const;

// 예시 환자의 날짜를 맞춘 날 (하루에 한 번만 맞추기 위한 기억)
let demoDatesFor = '';

// 초기 데이터 로드 (예시 환자는 예시 한의원 계정에만 넣음)
function initStorage() {
  if (!isDemoAccount()) return;
  const today = todayString();
  const names = Object.values(STORAGE_KEYS);
  if (demoDatesFor === today && names.every((name) => localStorage.getItem(name))) return;

  const demo = createDemoData(today);
  const read = <T,>(name: string, initial: T[]): T[] => {
    const data = localStorage.getItem(name);
    return data ? JSON.parse(data) : initial;
  };
  const data = refreshDemoDates(
    {
      patients: read(STORAGE_KEYS.PATIENTS, demo.patients),
      inbody: read(STORAGE_KEYS.INBODY, demo.inbody),
      meals: read(STORAGE_KEYS.MEALS, demo.meals),
      schedule: read(STORAGE_KEYS.SCHEDULE, demo.schedule),
    },
    today
  );
  localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(data.patients));
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(data.inbody));
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(data.meals));
  localStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(data.schedule));
  demoDatesFor = today;
}

// 환자 관련
export function getAllPatients(): Patient[] {
  initStorage();
  const data = localStorage.getItem(STORAGE_KEYS.PATIENTS);
  const patients: Patient[] = data ? JSON.parse(data) : [];
  const today = todayString();
  const records = new Map<string, InbodyRecord[]>();
  for (const r of getInbodyRecords()) records.set(r.patientId, [...(records.get(r.patientId) ?? []), r]);
  return patients.map(p =>
    withLatestInbody(p.birthDate ? { ...p, age: ageOn(p.birthDate, today) } : p, records.get(p.id) ?? [])
  );
}

export function getPatientById(id: string): Patient | undefined {
  const patients = getAllPatients();
  return patients.find(p => p.id === id);
}

export function savePatient(patient: Patient): void {
  const patients = getAllPatients();
  const index = patients.findIndex(p => p.id === patient.id);
  if (index >= 0) {
    patients[index] = patient;
  } else {
    patients.push(patient);
  }
  localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(patients));
}

// 환자와 그 환자의 인바디, 식단, 일정을 모두 지움
export function deletePatient(id: string): void {
  const others = <T extends { patientId: string }>(items: T[]) => items.filter(item => item.patientId !== id);
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(others(getMealRecords())));
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(others(getInbodyRecords())));
  localStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(others(getSchedule())));
  localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(getAllPatients().filter(p => p.id !== id)));
}

// 인바디 기록 관련 (항상 검사일이 오래된 순서로 돌려줌 → 마지막이 최신 기록)
export function getInbodyRecords(patientId?: string): InbodyRecord[] {
  initStorage();
  const data = localStorage.getItem(STORAGE_KEYS.INBODY);
  const records: InbodyRecord[] = data ? JSON.parse(data) : [];
  records.sort((a, b) => a.testedAt.localeCompare(b.testedAt));
  return patientId ? records.filter(r => r.patientId === patientId) : records;
}

export function getAllInbodyRecords(): InbodyRecord[] {
  return getInbodyRecords();
}

export function saveInbodyRecord(record: InbodyRecord): void {
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify([...getInbodyRecords(), record]));
}

// 데스크에서 올린 검사를 원장님이 열어 봄 (대시보드의 '새로 입력된 인바디'에서 빠짐)
export function markInbodySeen(id: string): void {
  const seenAt = new Date().toISOString();
  const records = getInbodyRecords().map(r => (r.id === id ? { ...r, seenAt } : r));
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(records));
}

export function deleteInbodyRecord(id: string): void {
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(getInbodyRecords().filter(r => r.id !== id)));
}

// 식단 기록 관련
export function getMealRecords(patientId?: string): MealRecord[] {
  initStorage();
  const data = localStorage.getItem(STORAGE_KEYS.MEALS);
  const meals: MealRecord[] = data ? JSON.parse(data) : [];
  return patientId ? meals.filter(m => m.patientId === patientId) : meals;
}

export function saveMealRecord(meal: MealRecord): void {
  const meals = getMealRecords();
  meals.push(meal);
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(meals));
}

export function updateMealRecord(meal: MealRecord): void {
  const meals = getMealRecords().map(m => (m.id === meal.id ? meal : m));
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(meals));
}

// 환자가 입력한 식단을 원장님이 열어 봄 (대시보드의 '새로 입력된 식단'에서 빠짐)
export function markMealsSeen(ids: string[]): void {
  const seenAt = new Date().toISOString();
  const meals = getMealRecords().map(m => (ids.includes(m.id) ? { ...m, seenAt } : m));
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(meals));
}

export function deleteMealRecord(id: string): void {
  const meals = getMealRecords().filter(m => m.id !== id);
  localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(meals));
}

// 일정 관련
export function getSchedule(): ScheduleItem[] {
  initStorage();
  const data = localStorage.getItem(STORAGE_KEYS.SCHEDULE);
  return data ? JSON.parse(data) : [];
}

export function getTodaySchedule(): ScheduleItem[] {
  const schedule = getSchedule();
  const today = todayString();
  return schedule.filter(s => s.scheduledAt.startsWith(today));
}

// 환자 참여 · 광고 설정
const ENGAGEMENT_KEY = 'dambaek_engagement_settings';

export function getEngagementSettings(): EngagementSettings {
  try {
    const data = localStorage.getItem(ENGAGEMENT_KEY);
    return data ? { ...DEFAULT_ENGAGEMENT_SETTINGS, ...JSON.parse(data) } : DEFAULT_ENGAGEMENT_SETTINGS;
  } catch {
    return DEFAULT_ENGAGEMENT_SETTINGS;
  }
}

export function saveEngagementSettings(settings: EngagementSettings): void {
  localStorage.setItem(ENGAGEMENT_KEY, JSON.stringify(settings));
}
