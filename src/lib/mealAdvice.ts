// 하루 식단의 탄단지와 비타민·미네랄을 기준과 비교해 섭취 제안을 만듦

import { sumMicros } from './micros.ts';
import { NUTRIENTS, nutrientReference, pickFocusNutrients } from './nutrition.ts';
import { NORMAL_FROM, proteinTarget } from './proteinAdvice.ts';
import type { ConstitutionDiet, MealRecord, NutrientKey, Patient } from './types';

// ---------- 기준값 (여기만 고치면 됨) ----------
// 에너지적정비율: 탄단지 열량 중 차지하는 % (2025 한국인 영양소 섭취기준)
export const ENERGY_RANGE = { carbs: [50, 65], fat: [15, 30] } as const;
const ADULT_AGE = 19; // 비타민·미네랄과 비율 기준표가 성인용이라 미성년자는 단백질만 봄
const MAX_NUTRIENTS = 4; // 한 번에 제안할 비타민·미네랄 수

// 영양소가 많은 음식. guide는 체질별 권장·절제 음식(dietByConstitution.ts)에 적힌 이름
interface Food {
  name: string;
  guide?: string[];
}
type MoreKey = 'protein' | 'carbs' | 'fat' | Exclude<NutrientKey, 'sodium'>;

const TOFU: Food = { name: '콩·두부', guide: ['콩·두부'] };
const EGG: Food = { name: '계란', guide: ['계란'] };
const CLAM: Food = { name: '조개류', guide: ['조개류', '해산물'] };
const OILY_FISH: Food = { name: '고등어·연어', guide: ['해산물'] };
const LEAN_PORK: Food = { name: '돼지 살코기', guide: ['돼지 살코기'] };
const BROWN_RICE: Food = { name: '현미', guide: ['현미'] };
const BARLEY: Food = { name: '보리', guide: ['보리'] };
const BUCKWHEAT: Food = { name: '메밀', guide: ['메밀'] };
const SEAWEED: Food = { name: '미역·다시마', guide: ['해조류'] };
const PERILLA: Food = { name: '들깨', guide: ['들깨'] };
const NUTS: Food = { name: '견과류', guide: ['잣'] };
const SPINACH: Food = { name: '시금치', guide: ['담백한 채소', '신선한 채소'] };

const FOODS: Record<MoreKey, Food[]> = {
  protein: [TOFU, EGG, { name: '닭고기', guide: ['닭고기'] }, { name: '흰살생선', guide: ['흰살생선', '해산물'] }, LEAN_PORK, { name: '오리고기', guide: ['오리고기'] }, { name: '새우', guide: ['새우', '해산물'] }],
  carbs: [{ name: '잡곡밥' }, BROWN_RICE, BARLEY, BUCKWHEAT, { name: '찹쌀·차조', guide: ['찹쌀·차조'] }, { name: '고구마' }],
  fat: [PERILLA, NUTS, OILY_FISH, { name: '들기름' }],
  fiber: [{ name: '버섯', guide: ['버섯'] }, { name: '우엉', guide: ['우엉'] }, BROWN_RICE, BARLEY, SEAWEED, { name: '나물 반찬', guide: ['담백한 채소', '신선한 채소'] }],
  calcium: [TOFU, PERILLA, { name: '멸치' }, { name: '우유·요구르트' }, SEAWEED],
  iron: [CLAM, { name: '소고기 살코기' }, LEAN_PORK, TOFU, SPINACH],
  magnesium: [BROWN_RICE, TOFU, NUTS, BUCKWHEAT, SPINACH],
  vitaminC: [{ name: '파프리카', guide: ['신선한 채소'] }, { name: '브로콜리', guide: ['신선한 채소'] }, { name: '귤' }, { name: '딸기' }],
  vitaminD: [OILY_FISH, EGG, { name: '말린 표고버섯', guide: ['버섯'] }],
  vitaminB12: [CLAM, OILY_FISH, EGG, { name: '소고기 살코기' }],
};
const LESS_TIPS = {
  carbs: '밥, 면, 떡의 양을 조금 줄이고 단 음료 피하기',
  fat: '튀김과 기름진 고기 대신 찜이나 삶은 살코기로 바꾸기',
  sodium: '국물은 남기고 김치, 장아찌, 양념장 줄이기',
};

// 체질 권장 음식을 앞에 두고, 절제 음식은 뺌
export function pickFoods(key: MoreKey, guide?: Pick<ConstitutionDiet, 'recommended' | 'restricted'>, max = 4) {
  const inList = (food: Food, list: string[] = []) => [food.name, ...(food.guide ?? [])].some((n) => list.includes(n));
  return FOODS[key]
    .filter((food) => !inList(food, guide?.restricted))
    .map((food) => ({ name: food.name, fits: inList(food, guide?.recommended) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits))
    .slice(0, max);
}

// ---------- 계산 ----------

export interface EnergyShare {
  key: 'carbs' | 'fat';
  label: string;
  percent: number;
  range: readonly [number, number];
  level: '낮음' | '적정' | '높음';
}
export interface Suggestion {
  key: string;
  label: string;
  reason: string; // 섭취량과 기준
  foods?: { name: string; fits: boolean }[]; // 더 먹을 음식
  tip?: string; // 줄이는 방법
}
export interface MealAdvice {
  protein: { grams: number; target: number; percent: number; level: '부족' | '보통' | '충족' };
  shares: EnergyShare[]; // 미성년자는 빈 목록
  more: Suggestion[];
  less: Suggestion[];
  notes: string[]; // 결과를 볼 때 알아야 할 점
}

const LABEL = { carbs: '탄수화물', fat: '지방' };
const num = (n: number) => n.toLocaleString('ko-KR');

export function adviseMeals(
  meals: MealRecord[],
  patient: Pick<Patient, 'age' | 'gender' | 'weight'>,
  guide?: Pick<ConstitutionDiet, 'recommended' | 'restricted'>,
): MealAdvice | null {
  if (meals.length === 0) return null;
  const sum = (key: 'protein' | 'carbs' | 'fat') =>
    Math.round(meals.reduce((total, m) => total + m.nutrition[key], 0) * 10) / 10;
  const grams = { protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  const more: Suggestion[] = [];
  const less: Suggestion[] = [];
  const notes: string[] = [];

  const absent = (['아침', '점심', '저녁'] as const).filter((type) => !meals.some((m) => m.mealType === type));
  if (absent.length > 0) notes.push(`${absent.join(', ')} 기록이 없어 실제보다 적게 나올 수 있습니다.`);

  // 단백질: 몸무게와 나이로 정한 하루 목표와 비교
  const target = proteinTarget(patient.weight, patient.age);
  const ratio = target > 0 ? grams.protein / target : 1;
  const level = ratio < NORMAL_FROM ? '부족' : ratio < 1 ? '보통' : '충족';
  if (ratio < 1) {
    more.push({
      key: 'protein',
      label: '단백질',
      reason: `목표까지 ${num(Math.round((target - grams.protein) * 10) / 10)}g`,
      foods: pickFoods('protein', guide),
    });
  }
  const protein = { grams: grams.protein, target, percent: Math.round(ratio * 100), level } as const;

  if (patient.age < ADULT_AGE) {
    notes.push('만 19세 미만은 단백질만 비교합니다.');
    return { protein, shares: [], more, less, notes };
  }

  // 탄수화물과 지방: 전체 열량에서 차지하는 비율
  const energy = { carbs: grams.carbs * 4, fat: grams.fat * 9 };
  const total = energy.carbs + energy.fat + grams.protein * 4;
  const shares: EnergyShare[] =
    total === 0
      ? []
      : (['carbs', 'fat'] as const).map((key) => {
          const percent = Math.round((energy[key] / total) * 100);
          const range = ENERGY_RANGE[key];
          return { key, label: LABEL[key], percent, range, level: percent < range[0] ? '낮음' : percent > range[1] ? '높음' : '적정' };
        });
  for (const { key, label, percent, range, level: share } of shares) {
    const reason = `열량의 ${percent}%, 권장 ${range[0]}~${range[1]}%`;
    if (share === '낮음') more.push({ key, label, reason, foods: pickFoods(key, guide) });
    if (share === '높음') less.push({ key, label, reason, tip: LESS_TIPS[key] });
  }

  // 비타민·미네랄
  const micros = sumMicros(meals);
  if (!micros) {
    notes.push('비타민·미네랄 값이 없는 식단이라 탄단지만 비교했습니다.');
    return { protein, shares, more, less, notes };
  }
  // 값이 없는 식단이 섞이면 합계가 낮아지므로, 부족은 따지지 않고 많은 것만 봄
  const complete = micros.count === meals.length;
  if (!complete) {
    notes.push(`식단 ${meals.length}건 중 ${meals.length - micros.count}건에 비타민·미네랄 값이 없어 부족한 영양소는 제안하지 않았습니다.`);
  }
  const unknown: string[] = []; // 성별을 몰라 비교하지 못한 영양소
  const compared = NUTRIENTS.flatMap((nutrient) => {
    const { key, label } = nutrient;
    const reference = nutrientReference(key, patient.gender || '여', patient.age);
    if (!patient.gender && reference !== nutrientReference(key, '남', patient.age)) {
      unknown.push(label);
      return [];
    }
    return [{ ...nutrient, amount: micros.micros[key], reference, ratio: micros.micros[key] / reference }];
  });
  if (complete && unknown.length > 0) notes.push(`성별이 없어 ${unknown.join(', ')}은 비교하지 못했습니다.`);

  const focus = pickFocusNutrients(
    compared.filter((n) => n.key === 'sodium' || (complete && n.ratio < NORMAL_FROM)),
    MAX_NUTRIENTS,
  );
  for (const { key, label, unit, amount, reference } of focus) {
    const reason = `약 ${num(amount)}${unit}, 기준 ${num(reference)}${unit}`;
    if (key === 'sodium') less.push({ key, label, reason, tip: LESS_TIPS.sodium });
    else more.push({ key, label, reason, foods: pickFoods(key, guide) });
  }
  return { protein, shares, more, less, notes };
}
