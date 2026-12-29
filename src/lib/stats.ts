// 통계 계산 함수

import type { Patient, InbodyRecord } from './types';

// 대시보드 통계
export interface DashboardStats {
  totalPatients: number; // 전체 환자 수
  activeTaking: number; // 복용 중 환자 수
  weeklyTests: number; // 이번 주 인바디 검사 건수
  proteinImprovement: number; // 단백질 개선율 %
}

export function calculateDashboardStats(
  patients: Patient[],
  inbodyRecords: InbodyRecord[]
): DashboardStats {
  const totalPatients = patients.length;
  const activeTaking = patients.filter(p => p.status === '복용중').length;

  // 이번 주 검사 건수 (최근 7일)
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weeklyTests = inbodyRecords.filter(r => {
    const testDate = new Date(r.testedAt);
    return testDate >= weekAgo;
  }).length;

  // 단백질 개선율: 증가한 환자 비율
  const improvedCount = patients.filter(p => p.proteinChange > 0).length;
  const proteinImprovement = totalPatients > 0
    ? Math.round((improvedCount / totalPatients) * 100)
    : 0;

  return {
    totalPatients,
    activeTaking,
    weeklyTests,
    proteinImprovement,
  };
}

// 평균 단백질량 추이 데이터 (월별)
export interface ProteinTrendData {
  month: string; // 화면 표시용 (예: '24.6월')
  takingGroup: number | null; // 복용군 평균 kg (그 달 검사가 없으면 null)
  nonTakingGroup: number | null; // 비복용군 평균 kg (그 달 검사가 없으면 null)
  takingCount: number; // 평균에 들어간 복용군 환자 수
  nonTakingCount: number; // 평균에 들어간 비복용군 환자 수
}

// 그래프에 보여줄 개월 수
const TREND_MONTHS = 6;

// 검사일을 달 번호(연 × 12 + 월)로 바꾼다. 날짜가 잘못됐으면 null
function toMonthIndex(testedAt: string): number | null {
  // '2024-06-01'처럼 날짜만 있으면 시간대 때문에 달이 밀리지 않도록 글자 그대로 읽는다
  const dateOnly = /^(\d{4})-(\d{2})-\d{2}$/.exec(testedAt);
  if (dateOnly) return Number(dateOnly[1]) * 12 + Number(dateOnly[2]) - 1;
  const date = new Date(testedAt);
  return Number.isNaN(date.getTime()) ? null : date.getFullYear() * 12 + date.getMonth();
}

function averageProtein(records: InbodyRecord[]): number | null {
  if (records.length === 0) return null;
  const sum = records.reduce((total, r) => total + r.protein, 0);
  return Math.round((sum / records.length) * 10) / 10;
}

// 저장된 인바디 기록을 월별로 평균낸다.
// - 마지막 검사가 있는 달까지 6개월을 보여준다.
// - 한 환자가 한 달에 여러 번 검사했으면 그 달의 마지막 검사만 쓴다.
// - 검사가 없는 달은 값을 만들지 않고 null로 둔다.
// - 복용 여부는 과거 이력이 저장되지 않으므로 환자의 현재 상태로 나눈다.
export function calculateProteinTrend(
  patients: Patient[],
  inbodyRecords: InbodyRecord[]
): ProteinTrendData[] {
  const statusById = new Map(patients.map(p => [p.id, p.status]));

  // 달 → 환자 → 그 달의 마지막 검사
  const byMonth = new Map<number, Map<string, InbodyRecord>>();
  for (const record of inbodyRecords) {
    const month = toMonthIndex(record.testedAt);
    if (month === null || !statusById.has(record.patientId) || !(record.protein > 0)) continue;

    const monthRecords = byMonth.get(month) ?? new Map<string, InbodyRecord>();
    const saved = monthRecords.get(record.patientId);
    if (!saved || new Date(record.testedAt) >= new Date(saved.testedAt)) {
      monthRecords.set(record.patientId, record);
    }
    byMonth.set(month, monthRecords);
  }
  if (byMonth.size === 0) return [];

  const lastMonth = Math.max(...byMonth.keys());
  return Array.from({ length: TREND_MONTHS }, (_, i) => {
    const month = lastMonth - TREND_MONTHS + 1 + i;
    const records = [...(byMonth.get(month)?.values() ?? [])];
    const taking = records.filter(r => statusById.get(r.patientId) === '복용중');
    const nonTaking = records.filter(r => statusById.get(r.patientId) !== '복용중');
    const year = String(Math.floor(month / 12)).slice(-2);

    return {
      month: `${year}.${(month % 12) + 1}월`,
      takingGroup: averageProtein(taking),
      nonTakingGroup: averageProtein(nonTaking),
      takingCount: taking.length,
      nonTakingCount: nonTaking.length,
    };
  });
}

// 단백질 표준값 도달 여부 계산
export function isProteinStandard(patient: Patient, protein: number): boolean {
  // 간단한 기준: 남성 10kg 이상, 여성 7.5kg 이상
  const standard = patient.gender === '남' ? 10 : 7.5;
  return protein >= standard;
}
