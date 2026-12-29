// 비타민·미네랄 합계 시험 (실행: npm test)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAnalysis } from '../supabase/functions/meal-photo/analysis.ts';
import { sumMicros } from '../src/lib/micros.ts';

const micros = { fiber: 6.14, calcium: 180.4, iron: 3.1, magnesium: 90, sodium: 1450, vitaminC: 20, vitaminD: 0.1, vitaminB12: 0.2 };

test('값이 있는 끼니만 더하고 몇 끼인지 알려준다', () => {
  const total = sumMicros([{ micros }, {}, { micros }])!;
  assert.equal(total.count, 2);
  assert.equal(total.micros.sodium, 2900);
  assert.equal(total.micros.vitaminB12, 0.4);
  assert.equal(sumMicros([{}, {}]), null);
});

test('비타민·미네랄이 없는 예전 답도 읽는다', () => {
  const answer = { isFood: true, mealName: '', foods: [], nutrition: { protein: 1.23, carbs: 0, fat: 0, calories: 0 }, confidence: '보통', note: '' };
  assert.equal(parseAnalysis(JSON.stringify(answer)).micros, undefined);
  assert.equal(parseAnalysis(JSON.stringify({ ...answer, micros })).micros?.fiber, 6.1);
});
