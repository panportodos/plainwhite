// 대시보드의 환자 목록 계산: 오늘 챙길 환자, 단백질 섭취 부족 환자

import { getDietByConstitution } from './dietByConstitution.ts';
import type { InbodyRecord, MealRecord, Patient } from './types';

// ---------- 기준값 (진료 방식에 맞게 여기만 고치면 됨) ----------
const PROTEIN_PER_KG = 1.2; // 앱 안의 하루 단백질 목표 (몸무게 1kg에 g). 환자 QR 화면의 나이별 기준은 proteinAdvice.ts
export const RETEST_DAYS = 30; // 마지막 검사 후 이만큼 지나면 재검사 대상
export const LOW_PROTEIN_PERCENT = 80; // 하루 평균 섭취량이 목표의 이 비율보다 낮으면 섭취 부족
export const NEW_PATIENT_DAYS = 7; // 등록한 지 며칠까지 신규 환자로 보여줄지
export const RECENT_MEAL_DAYS = 7; // 섭취량은 식단을 기록한 최근 며칠로 계산할지

const round1 = (n: number) => Math.round(n * 10) / 10;
const dayOf = (date: string) => date.slice(0, 10);

// 날짜 사이의 일수 (시각과 시간대에 상관없이 달력 날짜로 계산)
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(dayOf(to)) - Date.parse(dayOf(from))) / 86400000);
}

// 오늘 날짜 'YYYY-MM-DD' (사용 중인 기기의 시간 기준)
export function todayString(now = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

// 환자별로 묶고 날짜순으로 정렬 (같은 날이면 나중에 저장한 기록이 뒤)
function groupByPatient<T extends { patientId: string }>(items: T[], dateOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    if (Number.isNaN(Date.parse(dayOf(dateOf(item))))) continue;
    const group = groups.get(item.patientId);
    if (group) group.push(item);
    else groups.set(item.patientId, [item]);
  }
  groups.forEach((group) => group.sort((a, b) => dateOf(a).localeCompare(dateOf(b))));
  return groups;
}

const muscleRecords = (records: InbodyRecord[]) =>
  groupByPatient(records.filter((r) => r.skeletalMuscle > 0), (r) => r.testedAt);

// ---------- 신규 환자 ----------

// QR로 등록했지만 체질을 아직 정하지 않은 환자
export const needsConstitution = (p: Patient) => p.registeredBy === 'qr' && !p.constitution;

// 최근에 등록한 환자. 체질을 정하지 않은 환자는 날짜가 지나도 남겨 둠. 나중에 등록한 환자가 앞
export function getNewPatients(patients: Patient[], today: string): Patient[] {
  return patients
    .map((patient, order) => ({ patient, order }))
    .filter(({ patient }) => needsConstitution(patient) || daysBetween(patient.registeredAt, today) < NEW_PATIENT_DAYS)
    .sort((a, b) => dayOf(b.patient.registeredAt).localeCompare(dayOf(a.patient.registeredAt)) || b.order - a.order)
    .map(({ patient }) => patient);
}

// ---------- 1. 오늘 챙길 환자 ----------

export interface CareItem {
  patient: Patient;
  muscleLoss: number | null; // 지난 검사보다 줄어든 골격근량 kg (줄지 않았으면 null)
  lastTestDate: string | null; // 마지막 검사일 (검사 기록이 없으면 null)
  daysSinceTest: number | null;
  needsTest: boolean; // 검사한 지 오래됐거나 기록이 없음
}

// 복용을 중단한 환자는 빼고, 근육량이 많이 줄어든 순 → 검사한 지 오래된 순
export function getCareList(patients: Patient[], records: InbodyRecord[], today: string): CareItem[] {
  const byPatient = muscleRecords(records);
  return patients
    // 환자가 QR로 등록만 하고 아직 진료하지 않은 경우(체질 빈 값)는 뺌
    .filter((p) => p.status !== '중단' && !needsConstitution(p))
    .map((patient): CareItem => {
      const history = byPatient.get(patient.id) ?? [];
      const last = history.at(-1);
      const previous = history.at(-2);
      const loss = last && previous ? round1(previous.skeletalMuscle - last.skeletalMuscle) : 0;
      const days = last ? daysBetween(last.testedAt, today) : null;
      return {
        patient,
        muscleLoss: loss > 0 ? loss : null,
        lastTestDate: last ? dayOf(last.testedAt) : null,
        daysSinceTest: days,
        needsTest: days === null || days >= RETEST_DAYS,
      };
    })
    .filter((item) => item.muscleLoss !== null || item.needsTest)
    .sort(
      (a, b) =>
        (b.muscleLoss ?? 0) - (a.muscleLoss ?? 0) ||
        (b.daysSinceTest ?? Number.MAX_SAFE_INTEGER) - (a.daysSinceTest ?? Number.MAX_SAFE_INTEGER)
    );
}

// ---------- 2. 단백질 섭취 부족 환자 ----------

// 하루 단백질 목표 g (체중 × PROTEIN_PER_KG + 체질별 담백환 가산값). 식이 관리 화면과 같은 값
export function getProteinTarget(patient: Patient): number {
  const bonus = getDietByConstitution(patient.constitution)?.proteinBonus ?? 0;
  return Math.round(patient.weight * PROTEIN_PER_KG + bonus);
}

export interface LowProteinItem {
  patient: Patient;
  perDay: number; // 하루 평균 단백질 g
  target: number;
  percent: number; // 목표 대비 %
  dayCount: number; // 계산에 쓴 날 수
  mealCount: number; // 계산에 쓴 끼니 수
  lastDate: string; // 마지막으로 식단을 기록한 날
}

// 식단 기록이 있는 환자만 계산 (기록이 없으면 부족한지 알 수 없으므로 뺌)
export function getLowProtein(patients: Patient[], meals: MealRecord[]): LowProteinItem[] {
  const byPatient = groupByPatient(meals, (m) => m.recordedAt);
  return patients
    .filter((p) => p.status !== '중단')
    .flatMap((patient): LowProteinItem[] => {
      const history = byPatient.get(patient.id) ?? [];
      const days = [...new Set(history.map((m) => dayOf(m.recordedAt)))].slice(-RECENT_MEAL_DAYS);
      const target = getProteinTarget(patient);
      if (days.length === 0 || !(target > 0)) return [];
      const recent = history.filter((m) => dayOf(m.recordedAt) >= days[0]);
      const average = recent.reduce((sum, m) => sum + m.nutrition.protein, 0) / days.length;
      const percent = Math.round((average / target) * 100);
      if (percent >= LOW_PROTEIN_PERCENT) return [];
      return [{
        patient,
        perDay: round1(average),
        target,
        percent,
        dayCount: days.length,
        mealCount: recent.length,
        lastDate: days[days.length - 1],
      }];
    })
    .sort((a, b) => a.percent - b.percent);
}
