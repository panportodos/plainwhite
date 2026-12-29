// 예시 환자의 날짜를 오늘 기준으로 옮기기
//
// mockData.ts의 날짜는 2024년 6월 17일을 '오늘'로 보고 적은 것입니다.
// 예시 화면이 언제 봐도 최근 기록처럼 보이도록, 그날부터 지난 만큼 모든 날짜를 뒤로 옮깁니다.

import { MOCK_INBODY_RECORDS, MOCK_MEAL_RECORDS, MOCK_PATIENTS, MOCK_SCHEDULE } from './mockData.ts';
import type { InbodyRecord, MealRecord, Patient, ScheduleItem } from './types';

const MOCK_TODAY = '2024-06-17';

// 재검사할 때가 된 환자도 보이도록, 이 환자들의 검사는 며칠 더 앞으로 당김
const EXTRA_DAYS_AGO: Record<string, number> = { P002: 30, P005: 35 };

// 예시 환자의 생년월일 (QR 화면에서 이름과 함께 입력하면 그 환자에게 이어짐)
const DEMO_BIRTH: Record<string, string> = {
  P001: '1981-03-14', P002: '1988-07-02', P003: '1974-05-21', P004: '1997-09-08',
  P005: '1985-01-30', P006: '1971-06-17', P007: '1992-04-25', P008: '1978-08-11',
};

export interface DemoData {
  patients: Patient[];
  inbody: InbodyRecord[];
  meals: MealRecord[];
  schedule: ScheduleItem[];
}

// 'YYYY-MM-DD' 뒤에 시각이 붙어 있으면 시각은 그대로 둠
function addDays(date: string, days: number): string {
  const moved = new Date(Date.parse(date.slice(0, 10)) + days * 86400000);
  return moved.toISOString().slice(0, 10) + date.slice(10);
}

export function createDemoData(today: string): DemoData {
  const shift = Math.round((Date.parse(today) - Date.parse(MOCK_TODAY)) / 86400000);
  const testShift = (patientId: string) => shift - (EXTRA_DAYS_AGO[patientId] ?? 0);
  return {
    patients: MOCK_PATIENTS.map((p) => ({
      ...p,
      birthDate: DEMO_BIRTH[p.id],
      registeredAt: addDays(p.registeredAt, testShift(p.id)),
      lastTestDate: addDays(p.lastTestDate, testShift(p.id)),
    })),
    inbody: MOCK_INBODY_RECORDS.map((r) => ({ ...r, testedAt: addDays(r.testedAt, testShift(r.patientId)) })),
    meals: MOCK_MEAL_RECORDS.map((m) => ({ ...m, recordedAt: addDays(m.recordedAt, shift) })),
    schedule: MOCK_SCHEDULE.map((s) => ({ ...s, scheduledAt: addDays(s.scheduledAt, shift) })),
  };
}

// 이미 저장된 예시 기록의 날짜만 새로 맞춤. 둘러보는 분이 직접 넣거나 고친 내용은 그대로 둠
export function refreshDemoDates(saved: DemoData, today: string): DemoData {
  const fresh = createDemoData(today);
  const update = <T extends { id: string }>(items: T[], source: T[], key: keyof T): T[] => {
    const dates = new Map(source.map((item) => [item.id, item[key]]));
    return items.map((item) => (dates.has(item.id) ? { ...item, [key]: dates.get(item.id) } : item));
  };

  // 날짜를 직접 고친 식단은 옮기지 않음. 전에 저장된 예시 식단에는 비타민·미네랄 값을 채움
  const freshMeals = new Map(fresh.meals.map((m) => [m.id, m]));
  const meals = saved.meals.map((meal) => {
    const source = freshMeals.get(meal.id);
    if (!source || meal.editedAt) return meal;
    return { ...meal, recordedAt: source.recordedAt, micros: meal.micros ?? source.micros };
  });

  const inbody = update(saved.inbody, fresh.inbody, 'testedAt');
  const patients = update(saved.patients, fresh.patients, 'registeredAt').map((old) => {
    const patient = old.birthDate || !DEMO_BIRTH[old.id] ? old : { ...old, birthDate: DEMO_BIRTH[old.id] };
    const lastTestDate = inbody
      .filter((r) => r.patientId === patient.id)
      .reduce((latest, r) => (r.testedAt > latest ? r.testedAt : latest), '');
    return lastTestDate ? { ...patient, lastTestDate } : patient;
  });
  return {
    patients,
    inbody,
    meals,
    schedule: update(saved.schedule, fresh.schedule, 'scheduledAt'),
  };
}
