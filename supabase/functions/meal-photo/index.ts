// 식단 사진 체험용 서버 기능
//
// QR로 들어온 사람은 로그인하지 않으므로 누구나 부를 수 있음.
// 원장님의 Claude API 키는 서버 비밀값(ANTHROPIC_API_KEY)에만 있고, 답에는 절대 넣지 않음.
// 비용이 커지지 않도록 하루 전체 횟수와 한 인터넷 주소의 횟수를 제한함.
// 사진은 저장하지 않음.

import Anthropic from 'npm:@anthropic-ai/sdk@1.8.0';
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { buildAnalysisRequest, parseAnalysis } from './analysis.ts';

const DAILY_LIMIT = 300; // 하루 전체 (한국 시간 기준)
const VISITOR_HOURLY_LIMIT = 60; // 같은 와이파이를 쓰는 강의장을 생각해 넉넉하게
const MAX_IMAGE_CHARS = 3_000_000; // 줄인 사진은 보통 50만 자 안팎

const ALLOWED_ORIGINS = [
  'https://www.plainwhite.co.kr',
  'https://plainwhite.co.kr',
  'https://plainwhite-omega.vercel.app',
];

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
  if (Number(req.headers.get('content-length') ?? 0) > MAX_IMAGE_CHARS + 1000) {
    return fail(413, '사진이 너무 큽니다. 다른 사진으로 시도해 주세요.');
  }

  const input = await req.json().catch(() => null);
  const image = input?.image;
  const people = input?.people ?? 1;
  if (typeof image !== 'string' || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return fail(400, '사진을 읽을 수 없습니다. 다른 사진으로 시도해 주세요.');
  }
  if (image.length > MAX_IMAGE_CHARS) return fail(413, '사진이 너무 큽니다. 다른 사진으로 시도해 주세요.');
  if (!Number.isInteger(people) || people < 1 || people > 8) return fail(400, '인원을 다시 골라 주세요.');

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) return fail(503, '아직 체험 준비 중입니다. 잠시 뒤 다시 시도해 주세요.');

  // 횟수를 먼저 확인. 확인하지 못하면 분석하지 않음
  const secretKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: slot, error: slotError } = await db.rpc('take_meal_trial_slot', {
    p_visitor: await hashVisitor(req),
    p_daily_limit: DAILY_LIMIT,
    p_visitor_limit: VISITOR_HOURLY_LIMIT,
  });
  if (slotError) {
    console.error('take_meal_trial_slot', slotError.message);
    return fail(500, '분석하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  }
  if (slot === 'daily_limit') return fail(429, '오늘 체험 횟수가 모두 찼습니다. 내일 다시 이용해 주세요.');
  if (slot !== 'ok') return fail(429, '잠시 많이 사용하셨습니다. 1시간 뒤 다시 시도해 주세요.');

  try {
    const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
    const response = await client.messages.create(buildAnalysisRequest(image, people));
    if (response.stop_reason === 'refusal') {
      return fail(422, 'AI가 이 사진의 분석을 거절했습니다. 다른 사진으로 시도해 주세요.');
    }
    const text = response.content.find((b) => b.type === 'text');
    if (response.stop_reason !== 'end_turn' || text?.type !== 'text') {
      return fail(502, 'AI 응답이 완전하지 않습니다. 다시 시도해 주세요.');
    }
    return reply(200, { analysis: parseAnalysis(text.text) });
  } catch (error) {
    // 자세한 이유는 서버 기록에만 남기고 방문자에게는 보여주지 않음
    console.error('claude', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    if (error instanceof Anthropic.RateLimitError) {
      return fail(429, '요청이 많아 잠시 제한되었습니다. 1분 뒤 다시 시도해 주세요.');
    }
    return fail(502, '분석하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  }
});

// 인터넷 주소를 그대로 저장하지 않도록 날짜와 섞어 알아볼 수 없는 값으로 바꿈
async function hashVisitor(req: Request): Promise<string> {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const day = new Date().toISOString().slice(0, 10);
  const secret = Deno.env.get('ANTHROPIC_API_KEY'); // 서버만 아는 값
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}|${ip}|${secret}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
