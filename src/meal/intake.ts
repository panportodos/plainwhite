// 환자가 QR로 연 화면에서 한의원으로 식단을 보냄 (supabase/migrations/20261229050000_meal_intake.sql)

import type { MealRecord } from '../lib/types';

const URL_BASE = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc`;

export const intakeCode = new URLSearchParams(window.location.search).get('c');

const ERROR_TEXT: Record<string, string> = {
  unknown_code: '더 이상 쓰지 않는 QR입니다. 접수처에 문의해 주세요.',
  too_many: '지금 보낸 식단이 너무 많습니다. 잠시 뒤 다시 시도해 주세요.',
};

async function call<T>(name: string, args: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${URL_BASE}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify(args),
    });
  } catch (error) {
    throw new Error('인터넷 연결을 확인해 주세요.', { cause: error });
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(ERROR_TEXT[body?.message] ?? '보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  return body as T;
}

// 한의원 이름. 없는 QR이면 null
export const fetchClinicName = (code: string) => call<string | null>('meal_intake_clinic', { p_code: code });

export async function sendMeals(code: string, visit: string, records: MealRecord[]): Promise<void> {
  const meals = records.map(({ recordedAt, mealType, foodName, imageUrl, nutrition, micros, aiFoods, people }) => ({
    recordedAt, mealType, foodName, imageUrl, nutrition, micros, aiFoods, people,
  }));
  // 일부만 보내지는 일이 없도록 한 번에 보냄
  if (meals.length > 30) throw new Error('한 번에 30장까지 보낼 수 있습니다. 사진을 나눠서 보내 주세요.');
  await call('send_meals', { p_code: code, p_visit: visit, p_meals: meals });
}
