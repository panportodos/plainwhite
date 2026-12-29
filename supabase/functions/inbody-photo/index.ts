// 인바디 종이 사진을 읽는 서버 기능 (데스크 직원용 QR 화면에서 씀)
//
// 로그인 없이 부르지만, 한의원의 인바디 QR 번호가 있어야만 읽어 줌.
// Claude API 키는 서버 비밀값(ANTHROPIC_API_KEY)에만 있고, 답에는 절대 넣지 않음.
// 사진과 읽은 값은 여기에 저장하지 않고 기록(console)에도 남기지 않음.

import Anthropic from 'npm:@anthropic-ai/sdk@1.8.0';
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { buildSheetRequest, parseReading } from './sheet.ts';

const MAX_IMAGE_CHARS = 4_000_000;

const ALLOWED_ORIGINS = [
  'https://www.plainwhite.co.kr',
  'https://plainwhite.co.kr',
  'https://plainwhite-omega.vercel.app',
];

const AGAIN = '종이를 읽지 못했습니다. 다시 찍어 주세요.';
const SLOT_ERROR: Record<string, [number, string]> = {
  unknown_code: [403, '지금은 쓰지 않는 QR입니다. 설정 화면의 새 QR을 써 주세요.'],
  too_many: [429, '오늘 읽을 수 있는 횟수가 모두 찼습니다. 담백보감의 인바디 스캔 화면에서 직접 입력해 주세요.'],
};

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'content-type, apikey',
    'Access-Control-Allow-Methods': 'POST',
    Vary: 'Origin',
  };
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  const fail = (status: number, error: string) => reply(status, { error });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return fail(405, '잘못된 요청입니다.');
  if (!ALLOWED_ORIGINS.includes(origin)) return fail(403, '이 화면에서는 쓸 수 없습니다.');
  if (Number(req.headers.get('content-length') ?? 0) > MAX_IMAGE_CHARS + 1000) return fail(413, '사진이 너무 큽니다.');

  const input = await req.json().catch(() => null);
  const image = input?.image;
  const code = input?.code;
  if (typeof image !== 'string' || image.length > MAX_IMAGE_CHARS || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return fail(400, '사진을 열 수 없습니다. 다시 찍어 주세요.');
  }
  if (typeof code !== 'string' || code.length > 40) return fail(...SLOT_ERROR.unknown_code);

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return fail(503, '아직 준비 중입니다. 잠시 뒤 다시 시도해 주세요.');

  // QR 번호와 횟수를 먼저 확인. 확인하지 못하면 읽지 않음
  const secretKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: slot, error: slotError } = await db.rpc('take_inbody_photo_slot', { p_code: code });
  if (slotError) {
    console.error('take_inbody_photo_slot', slotError.message);
    return fail(500, AGAIN);
  }
  if (slot !== 'ok') return fail(...(SLOT_ERROR[slot] ?? [500, AGAIN]));

  try {
    const client = new Anthropic({ apiKey, timeout: 90_000, maxRetries: 1 });
    const response = await client.beta.messages.create(buildSheetRequest(image));
    const text = response.content.find((b) => b.type === 'text');
    if (response.stop_reason !== 'end_turn' || text?.type !== 'text') {
      console.error('claude stop_reason', response.stop_reason);
      return fail(502, AGAIN);
    }
    return reply(200, { reading: parseReading(text.text) });
  } catch (error) {
    console.error('claude', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : 'parse error');
    if (error instanceof Anthropic.RateLimitError) return fail(429, '요청이 많습니다. 1분 뒤 다시 시도해 주세요.');
    return fail(502, AGAIN);
  }
});
