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

// 단백질 표준값 도달 여부 계산
export function isProteinStandard(patient: Patient, protein: number): boolean {
  // 간단한 기준: 남성 10kg 이상, 여성 7.5kg 이상
  const standard = patient.gender === '남' ? 10 : 7.5;
  return protein >= standard;
}
