// 차트번호 비교와 이름 가리기
// 서버(supabase/migrations/20261229060000_meal_to_chart.sql)와 같은 규칙. 고치면 둘 다 고쳐야 함

import type { Patient } from './types';

// 휴대폰 숫자판으로 입력하므로 숫자만 비교 (예: CH-2026-001 → 2026001)
export const chartDigits = (chart: string) => chart.replace(/[^0-9]/g, '').replace(/^0+/, '');

// 숫자가 같은 환자가 둘 이상이면 다른 사람 차트에 들어갈 수 있으므로 찾지 못한 것으로 봄
export function findByChart(patients: Patient[], chart: string): Patient | null {
  const digits = chartDigits(chart);
  const found = digits ? patients.filter((p) => chartDigits(p.chartNumber) === digits) : [];
  return found.length === 1 ? found[0] : null;
}

// 김민서 → 김○서
export function maskName(name: string): string {
  const letters = [...name.trim()];
  if (letters.length <= 1) return '○';
  if (letters.length === 2) return `${letters[0]}○`;
  return letters[0] + '○'.repeat(letters.length - 2) + letters.at(-1);
}
