// 식단 사진 분석의 공통 부분: AI에게 보내는 요청과 답의 형태
// 앱(브라우저)과 체험용 서버 기능(index.ts)이 함께 씀. 여기를 고치면 서버 기능도 다시 배포해야 함

// 비용 절약을 위해 가장 저렴한 모델 사용
const MODEL = 'claude-haiku-5-5';

// ---------- 분석 결과 형태 ----------

// 비타민·미네랄·식이섬유. 단위는 이름 뒤 괄호와 같음
const MICRO_GUIDE = {
  fiber: '식이섬유(g)',
  calcium: '칼슘(mg)',
  iron: '철(mg)',
  magnesium: '마그네슘(mg)',
  sodium: '나트륨(mg)',
  vitaminC: '비타민 C(mg)',
  vitaminD: '비타민 D(μg)',
  vitaminB12: '비타민 B12(μg)',
};
export type NutrientKey = keyof typeof MICRO_GUIDE;
export type Micros = Record<NutrientKey, number>;
export const MICRO_KEYS = Object.keys(MICRO_GUIDE) as NutrientKey[];

export interface AnalyzedFood {
  name: string; // 음식 이름
  amount: string; // 추정 양 (예: "1공기(210g)")
  protein: number; // g
}

export interface MealAnalysis {
  isFood: boolean; // 음식 사진이 맞는지
  mealName: string; // 한 줄 식단 이름 (예: "현미밥, 된장국, 고등어구이")
  foods: AnalyzedFood[];
  nutrition: { protein: number; carbs: number; fat: number; calories: number };
  micros?: Micros; // 예전 서버 기능의 답에는 없음
  confidence: '높음' | '보통' | '낮음';
  note: string; // 추정 근거나 주의점 (한 줄에 한 가지)
}

// Claude가 반드시 이 형식(JSON)으로만 답하도록 하는 스키마
const ANALYSIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['isFood', 'mealName', 'foods', 'nutrition', 'micros', 'confidence', 'note'],
  properties: {
    isFood: { type: 'boolean' },
    mealName: { type: 'string' },
    foods: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'amount', 'protein'],
        properties: {
          name: { type: 'string' },
          amount: { type: 'string' },
          protein: { type: 'number' },
        },
      },
    },
    nutrition: {
      type: 'object',
      additionalProperties: false,
      required: ['protein', 'carbs', 'fat', 'calories'],
      properties: {
        protein: { type: 'number' },
        carbs: { type: 'number' },
        fat: { type: 'number' },
        calories: { type: 'number' },
      },
    },
    micros: {
      type: 'object',
      additionalProperties: false,
      required: MICRO_KEYS,
      properties: Object.fromEntries(
        MICRO_KEYS.map((key) => [key, { type: 'number', description: MICRO_GUIDE[key] }]),
      ),
    },
    confidence: { type: 'string', enum: ['높음', '보통', '낮음'] },
    note: { type: 'string' },
  },
};

const SYSTEM_PROMPT = `당신은 한의원에서 환자의 영양 섭취를 관리하는 임상영양 보조자입니다.
환자가 찍은 식사 사진 한 장을 보고, 사진에 보이는 음식과 양을 추정해 영양소를 계산합니다.

- 한국 가정식·외식 기준 1인분 분량과 식품의약품안전처 식품영양성분 DB 수준의 값을 기준으로 추정하세요.
- 그릇·수저 크기, 남긴 양 등을 고려해 실제로 먹은 양을 추정하세요. 여러 사람 몫이 보이면 1인분만 계산하고 note에 적으세요.
- 함께 먹은 인원이 주어지면 환자 1명이 먹은 양만 계산하세요. 찌개·고기·큰 접시처럼 나눠 먹는 음식은 인원수로 나누고, 개인 밥·국처럼 각자 먹는 음식은 나누지 말고 1명분만 넣으세요. foods의 amount와 protein도 1명분으로 쓰세요.
- 단백질 보충제, 환(丸), 쉐이크, 두유 등 단백질 제품이 보이면 포장의 영양성분표를 읽을 수 있으면 그 값을 쓰세요.
- foods의 protein 합계가 nutrition.protein과 같도록 하세요. 숫자는 소수점 첫째 자리까지만 쓰세요.
- micros에는 이 식사 전체(환자 1명분)의 ${Object.values(MICRO_GUIDE).join(', ')}을 추정해 쓰세요. 나트륨은 양념, 국물, 김치, 장류까지 포함하세요. 단위(mg, μg)를 틀리지 않게 주의하고, 거의 들어 있지 않은 영양소는 0으로 쓰세요.
- 음식이 아니거나 판단이 불가능하면 isFood를 false로, nutrition과 micros는 모두 0으로 하고 note에 이유를 쓰세요.
- 모든 텍스트는 한국어로 짧게 쓰세요.
- note는 줄글로 쓰지 말고 개조식으로 쓰세요. "밥그릇 크기 기준으로 양 추정"처럼 명사로 끝내고, 한 줄에 한 가지씩 최대 3줄로 줄바꿈해 쓰세요.`;

// ---------- 요청과 답 ----------

// people: 환자를 포함해 함께 먹은 총 인원 (1이면 혼자)
export function buildAnalysisRequest(imageData: string, people: number) {
  return {
    model: MODEL,
    max_tokens: 8000, // 사진 한 장이 쓸 수 있는 답변 토큰의 상한
    output_config: {
      effort: 'low' as const, // 생각하는 양을 줄여 토큰 절약
      format: { type: 'json_schema' as const, schema: ANALYSIS_SCHEMA },
    },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user' as const,
        content: [
          {
            type: 'image' as const,
            source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: imageData },
          },
          {
            type: 'text' as const,
            text:
              (people > 1 ? `이 식사는 환자를 포함해 총 ${people}명이 나눠 먹었습니다. ` : '') +
              '이 식사 사진의 음식, 양, 영양소를 추정해 주세요.',
          },
        ],
      },
    ],
  };
}

// mg 단위의 큰 값은 정수로, 작은 값은 소수점 첫째 자리까지
export function roundMicros(micros: Micros): Micros {
  const round = (n: number) => (n >= 20 ? Math.round(n) : Math.round(n * 10) / 10);
  return Object.fromEntries(MICRO_KEYS.map((key) => [key, round(micros[key])])) as Micros;
}

export function parseAnalysis(text: string): MealAnalysis {
  const parsed = JSON.parse(text) as MealAnalysis;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  parsed.nutrition = {
    protein: round1(parsed.nutrition.protein),
    carbs: round1(parsed.nutrition.carbs),
    fat: round1(parsed.nutrition.fat),
    calories: Math.round(parsed.nutrition.calories),
  };
  if (parsed.micros) parsed.micros = roundMicros(parsed.micros);
  return parsed;
}
