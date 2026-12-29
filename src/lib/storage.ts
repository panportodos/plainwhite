// localStorage 래퍼
// 나중에 실제 API로 교체할 때 이 파일만 수정하면 됨

import type { Patient, InbodyRecord, MealRecord, ScheduleItem } from './types';
import { DEFAULT_ENGAGEMENT_SETTINGS, type EngagementSettings } from './engagement';
import { MOCK_PATIENTS, MOCK_INBODY_RECORDS, MOCK_MEAL_RECORDS, MOCK_SCHEDULE } from './mockData';

const STORAGE_KEYS = {
  PATIENTS: 'dambaek_patients',
  INBODY: 'dambaek_inbody',
  MEALS: 'dambaek_meals',
  SCHEDULE: 'dambaek_schedule',
} as const;

// 초기 데이터 로드
function initStorage() {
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

// 검사 결과를 저장하고, 환자 정보의 '최신 검사' 요약도 함께 맞춤
// 저장 공간 부족 등으로 실패하면 원래대로 되돌리고 오류를 던짐
export function saveInbodyRecord(record: InbodyRecord): void {
  const records = getInbodyRecords();
  const before = JSON.stringify(records);
  records.push(record);
  localStorage.setItem(STORAGE_KEYS.INBODY, JSON.stringify(records));

  const patient = getPatientById(record.patientId);
  if (!patient) return;
  try {
    savePatient(withLatestInbody(patient, getInbodyRecords(patient.id)));
  } catch (error) {
    localStorage.setItem(STORAGE_KEYS.INBODY, before);
    throw error;
  }
}

// 검사일 순 기록에서 최신 검사값과 직전 검사 대비 단백질 변화를 환자 정보에 반영
// (지난 날짜의 검사를 나중에 입력해도 최신 검사가 바뀌지 않음)
function withLatestInbody(patient: Patient, records: InbodyRecord[]): Patient {
  const latest = records.at(-1);
  if (!latest) return patient;
  const previous = records.at(-2);
  return {
    ...patient,
    weight: latest.weight,
    bmi: latest.bmi,
    latestBia: {
      skeletalMuscle: latest.skeletalMuscle,
      bodyFat: latest.bodyFat,
      bodyFatPercent: latest.bodyFatPercent,
      bmr: latest.bmr,
      bodyWater: latest.bodyWater,
      visceralFat: latest.visceralFat,
    },
    proteinChange: previous ? Math.round((latest.protein - previous.protein) * 10) / 10 : 0,
    lastTestDate: latest.testedAt,
  };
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
