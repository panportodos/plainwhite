// 체험용 분석: 사진을 서버 기능(supabase/functions/meal-photo)으로 보냄
// API 키는 서버에만 있고 이 화면에는 없음

import { preparePhoto, type MealAnalysis } from '../lib/mealPhotoAnalysis';

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/meal-photo`;

export async function analyzeTrialPhoto(file: File, people = 1): Promise<MealAnalysis> {
  const image = await preparePhoto(file);
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ image, people }),
    });
  } catch (error) {
    throw new Error('인터넷 연결을 확인해 주세요.', { cause: error });
  }
  const body = (await response.json().catch(() => null)) as { analysis?: MealAnalysis; error?: string } | null;
  if (!response.ok || !body?.analysis) {
    throw new Error(body?.error ?? '분석하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  }
  return body.analysis;
}
