// 하루 단백질 권장량, 사진으로 본 섭취량, 동글단백 권고량

import type { MealRecord } from './types';

// ---------- 기준값 (여기만 고치면 됨) ----------
// 몸무게 1kg에 하루 1.2g: 대한노인병학회·한국영양학회의 근감소증 예방 권고 (2018)
// https://pmc.ncbi.nlm.nih.gov/articles/PMC7387625
export const PROTEIN_PER_KG = 1.2;
export const PACK_PROTEIN = 8; // 동글단백 1포(10g)의 단백질 g
export const MAX_PACKS = 2; // 하루 최대 포수 (제품 안내 페이지의 "하루에 2회, 한 번에 1포")
const ADULT_AGE = 19; // 성인 기준이므로 이보다 어리면 계산하지 않음

export interface ProteinAdvice {
  target: number; // 하루 권장량 g
  perDay: number | null; // 사진처럼 하루 세 끼를 먹을 때의 섭취량 g (간식 사진만 있으면 null)
  shortage: number; // 하루 부족한 양 g
  packs: number; // 동글단백 하루 포수 (부족하지 않으면 0)
}

export function adviseProtein(
  weight: number,
  age: number,
  meals: Pick<MealRecord, 'mealType' | 'recordedAt' | 'nutrition'>[],
): ProteinAdvice | null {
  if (age < ADULT_AGE) return null;
  const target = Math.round(weight * PROTEIN_PER_KG);
  const sum = (list: typeof meals) => list.reduce((total, m) => total + m.nutrition.protein, 0);
  const days = new Set(meals.map((m) => m.recordedAt.slice(0, 10))).size;
  const snacks = meals.filter((m) => m.mealType === '간식');
  // 같은 날 같은 끼니를 여러 장 찍었으면 한 끼로 봄
  const mains = meals.filter((m) => m.mealType !== '간식');
  const mainCount = new Set(mains.map((m) => m.recordedAt.slice(0, 10) + m.mealType)).size;
  if (mainCount === 0) return { target, perDay: null, shortage: 0, packs: 0 };

  const perDay = Math.round((sum(mains) / mainCount) * 3 + sum(snacks) / days);
  const shortage = Math.max(0, target - perDay);
  return { target, perDay, shortage, packs: Math.min(MAX_PACKS, Math.round(shortage / PACK_PROTEIN)) };
}
