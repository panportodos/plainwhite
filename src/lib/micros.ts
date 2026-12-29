// 비타민·미네랄 추정값의 이름, 단위, 합계

import {
  MICRO_KEYS,
  roundMicros,
  type Micros,
  type NutrientKey,
} from '../../supabase/functions/meal-photo/analysis.ts';

export const MICRO_LABELS: { key: NutrientKey; label: string; unit: string }[] = [
  { key: 'vitaminC', label: '비타민 C', unit: 'mg' },
  { key: 'vitaminD', label: '비타민 D', unit: 'μg' },
  { key: 'vitaminB12', label: '비타민 B12', unit: 'μg' },
  { key: 'calcium', label: '칼슘', unit: 'mg' },
  { key: 'iron', label: '철', unit: 'mg' },
  { key: 'magnesium', label: '마그네슘', unit: 'mg' },
  { key: 'sodium', label: '나트륨', unit: 'mg' },
  { key: 'fiber', label: '식이섬유', unit: 'g' },
];

// 여러 끼의 합계. 값이 없는 끼니가 하나라도 있으면 합계가 실제보다 낮아지므로 몇 끼로 계산했는지 함께 돌려줌
export function sumMicros(meals: { micros?: Micros }[]): { micros: Micros; count: number } | null {
  const known = meals.flatMap((meal) => meal.micros ?? []);
  if (known.length === 0) return null;
  const total = Object.fromEntries(
    MICRO_KEYS.map((key) => [key, known.reduce((sum, m) => sum + m[key], 0)]),
  ) as Micros;
  return { micros: roundMicros(total), count: known.length };
}
