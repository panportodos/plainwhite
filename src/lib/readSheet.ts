// 인바디 종이 사진에서 숫자 읽기. 데스크 QR 화면과 원장님의 인바디 입력 화면이 함께 씀
// 서버 쪽: supabase/functions/inbody-photo

import type { SheetReading } from '../../supabase/functions/inbody-photo/sheet';
import { prepareSheet } from './mealPhotoAnalysis';

// code: 한의원의 인바디 QR 번호 (예시 계정이 서버를 쓰지 못하면 'demo')
export async function readSheet(file: File, code: string): Promise<SheetReading> {
  const image = await prepareSheet(file);
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/inbody-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ image, code }),
    });
  } catch (error) {
    throw new Error('인터넷 연결을 확인해 주세요.', { cause: error });
  }
  const body = (await response.json().catch(() => null)) as { reading?: SheetReading; error?: string } | null;
  if (!response.ok || !body?.reading) throw new Error(body?.error ?? '종이를 읽지 못했습니다. 다시 찍어 주세요.');
  if (!body.reading.isSheet) throw new Error('인바디 종이가 보이지 않습니다. 종이 전체가 나오게 다시 찍어 주세요.');
  return body.reading;
}
