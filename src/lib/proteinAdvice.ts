// 하루 단백질 권장량, 사진으로 본 섭취량, 동글단백 권고량

import type { MealRecord } from './types';

// ---------- 기준값 (여기만 고치면 됨) ----------
// 나이별 하루 단백질 (몸무게 1kg에 g). 원장님이 준 생애주기 표의 범위 중 높은 쪽 값
// 환자 QR 화면과 원장님 화면(식이 관리, 섭취 부족 환자)이 함께 씀
const PROTEIN_BY_AGE = [
  { from: 65, perKg: 1.0 }, // 0.94~1.00
  { from: 50, perKg: 0.92 }, // 0.91~0.92
  { from: 19, perKg: 0.98 }, // 0.91~0.98
  { from: 12, perKg: 1.18 }, // 1.02~1.18
  { from: 6, perKg: 1.46 }, // 1.29~1.46
  { from: 1, perKg: 1.67 }, // 1.47~1.67
  { from: 0, perKg: 1.82 }, // 1.76~1.82
];
export const PACK_PROTEIN = 8; // 동글단백 1포(10g)의 단백질 g
export const MAX_PACKS = 2; // 하루 최대 포수 (제품 안내 페이지의 "하루에 2회, 한 번에 1포")
const ADULT_AGE = 19; // 동글단백은 성인에게만 권함

export const proteinPerKg = (age: number) => PROTEIN_BY_AGE.find((row) => age >= row.from)?.perKg ?? 1;

// 하루 단백질 목표 g
export const proteinTarget = (weight: number, age: number) => Math.round(weight * proteinPerKg(age));

export interface ProteinAdvice {
  perKg: number; // 이 나이의 기준: 몸무게 1kg에 g
  target: number; // 하루 권장량 g
  perDay: number | null; // 사진처럼 하루 세 끼를 먹을 때의 섭취량 g (간식 사진만 있으면 null)
  shortage: number; // 하루 부족한 양 g
  enough: boolean; // 충분함 (부족한 양이 1포의 절반보다 적은 경우까지)
  packs: number; // 동글단백 하루 포수 (충분하거나 미성년자면 0)
}

export function adviseProtein(
  weight: number,
  age: number,
  meals: Pick<MealRecord, 'mealType' | 'recordedAt' | 'nutrition'>[],
): ProteinAdvice {
  const perKg = proteinPerKg(age);
  const target = proteinTarget(weight, age);
  const sum = (list: typeof meals) => list.reduce((total, m) => total + m.nutrition.protein, 0);
  const days = new Set(meals.map((m) => m.recordedAt.slice(0, 10))).size;
  const snacks = meals.filter((m) => m.mealType === '간식');
  // 같은 날 같은 끼니를 여러 장 찍었으면 한 끼로 봄
  const mains = meals.filter((m) => m.mealType !== '간식');
  const mainCount = new Set(mains.map((m) => m.recordedAt.slice(0, 10) + m.mealType)).size;
  if (mainCount === 0) return { perKg, target, perDay: null, shortage: 0, enough: false, packs: 0 };

  const perDay = Math.round((sum(mains) / mainCount) * 3 + sum(snacks) / days);
  const shortage = Math.max(0, target - perDay);
  const needed = Math.round(shortage / PACK_PROTEIN);
  return {
    perKg,
    target,
    perDay,
    shortage,
    enough: needed === 0,
    packs: age >= ADULT_AGE ? Math.min(MAX_PACKS, needed) : 0,
  };
}
