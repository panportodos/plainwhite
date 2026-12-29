// 환자 기록 읽기와 쓰기

import { isDemoAccount } from './auth';
// 아래 코드의 localStorage는 '로그인한 한의원의 저장소'를 뜻함 (실제 한의원의 기록은 서버에 저장됨)
import { clinicStorage as localStorage } from './clinicStorage';
import type { Patient, InbodyRecord, MealRecord, ScheduleItem } from './types';
import { DEFAULT_ENGAGEMENT_SETTINGS, type EngagementSettings } from './engagement';
import { makeRandomInbodyRecord } from './randomInbody';
import { MOCK_PATIENTS, MOCK_INBODY_RECORDS, MOCK_MEAL_RECORDS, MOCK_SCHEDULE } from './mockData';

const STORAGE_KEYS = {
  PATIENTS: 'dambaek_patients',
  INBODY: 'dambaek_inbody',
  MEALS: 'dambaek_meals',
  SCHEDULE: 'dambaek_schedule',
} as const;

// 초기 데이터 로드 (예시 환자는 예시 한의원 계정에만 넣음)
function initStorage() {
  if (!isDemoAccount()) return;
  if (!localStorage.getItem(STORAGE_KEYS.PATIENTS)) {
    localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(MOCK_PATIENTS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.INBODY)) {
    localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(MOCK_INBODY_RECORDS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.MEALS)) {
    localStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(MOCK_MEAL_RECORDS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.SCHEDULE)) {
    localStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(MOCK_SCHEDULE));
  }
}

// 환자 관련
export function getAllPatients(): Patient[] {
  initStorage();
  const data = localStorage.getItem(STORAGE_KEYS.PATIENTS);
  return data ? JSON.parse(data) : [];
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

// 인바디 기록 관련
export function getInbodyRecords(patientId?: string): InbodyRecord[] {
  initStorage();
  const data = localStorage.getItem(STORAGE_KEYS.INBODY);
  const records: InbodyRecord[] = data ? JSON.parse(data) : [];
  return patientId ? records.filter(r => r.patientId === patientId) : records;
}

export function getAllInbodyRecords(): InbodyRecord[] {
  return getInbodyRecords();
}

export function saveInbodyRecord(record: InbodyRecord): void {
  const records = getInbodyRecords();
  records.push(record);
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(records));
}

// [임시] 모든 환자에게 시험용 랜덤 기록을 1건씩 붙임 (다시 누르면 이전 랜덤 기록을 교체)
export function attachRandomInbodyRecords(): void {
  const real = getInbodyRecords().filter(r => !r.isRandom);
  const records = [...real];
  getAllPatients().forEach(p => {
    const latest = real
      .filter(r => r.patientId === p.id)
      .sort((a, b) => a.testedAt.localeCompare(b.testedAt))
      .at(-1);
    const random = makeRandomInbodyRecord(p, latest);
    // 같은 날 실제 검사가 있으면 랜덤 기록을 그 앞에 넣어, 실제 기록이 최신으로 보이게 함
    const index = records.findIndex(r => r.patientId === p.id && r.testedAt >= random.testedAt);
    records.splice(index >= 0 ? index : records.length, 0, random);
  });
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(records));
}

// [임시] 시험용 랜덤 기록만 모두 삭제 (실제 기록은 그대로)
export function removeRandomInbodyRecords(): void {
  const real = getInbodyRecords().filter(r => !r.isRandom);
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(real));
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
  const today = new Date().toISOString().split('T')[0];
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
