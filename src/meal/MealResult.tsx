// 환자에게 보여주는 결과: 하루 권장량, 부족한 양, 동글단백 포수, 사진별 분석

import { MICRO_LABELS } from '../lib/micros';
import { adviseProtein, PACK_PROTEIN, PROTEIN_PER_KG } from '../lib/proteinAdvice';
import type { Person } from '../lib/qrPatient';
import { BigButton } from './BigButton';
import type { IntakeMeal } from './intake';

export function MealResult({ person, age, meals, onMore, onFinish }: {
  person: Person;
  age: number;
  meals: IntakeMeal[];
  onMore: () => void;
  onFinish: () => void;
}) {
  const advice = adviseProtein(person.weight, age, meals);
  const rest = advice ? advice.shortage - advice.packs * PACK_PROTEIN : 0;
  const sorted = [...meals].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));

  return (
    <div className="space-y-8">
      <h1 className="text-3xl leading-snug font-bold text-ink">{person.name} 님의 결과</h1>

      {advice && (
        <section className="space-y-4">
          <dl className="space-y-3 text-xl text-ink">
            <Row label="하루에 필요한 단백질" value={`${advice.target}g`} />
            {advice.perDay !== null && <Row label="이렇게 하루 세 끼를 드시면" value={`${advice.perDay}g`} />}
          </dl>
          {advice.perDay !== null && (
            <p className="rounded-lg bg-navy p-4 text-2xl leading-snug font-bold text-white">
              {advice.packs > 0 ? `하루에 ${advice.shortage}g 부족합니다` : '단백질을 잘 드시고 있습니다'}
            </p>
          )}
          {advice.packs > 0 && (
            <div className="rounded-lg border-2 border-ink p-4 text-ink">
              <p className="text-2xl leading-snug font-bold">동글단백 하루 {advice.packs}포</p>
              <p className="mt-2 text-xl leading-relaxed">
                1포에 단백질 {PACK_PROTEIN}g입니다.
                {rest > 0 && ` 나머지 ${rest}g은 음식으로 드세요.`}
              </p>
            </div>
          )}
          <p className="text-xl leading-relaxed text-ink">
            <strong>콩팥병이 있거나 단백질을 줄이라는 말을 들으셨다면</strong> 늘리기 전에 의료진과 상의하세요.
          </p>
        </section>
      )}

      {sorted.map((meal) => (
        <section key={meal.key} className="border-t-2 border-border pt-6 text-xl text-ink">
          <h2 className="text-2xl font-bold">
            {Number(meal.recordedAt.slice(8, 10))}일 {meal.mealType}
          </h2>
          <img src={meal.imageUrl} alt="" className="mt-3 w-full max-h-56 object-cover rounded-lg" />
          <ul className="mt-4 list-disc space-y-1 pl-6">
            {(meal.aiFoods ?? []).map((food, i) => (
              <li key={i}>
                {food.name} {food.amount}
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2">
            <Row label="탄수화물" value={`${meal.nutrition.carbs}g`} />
            <Row label="단백질" value={`${meal.nutrition.protein}g`} />
            <Row label="지방" value={`${meal.nutrition.fat}g`} />
            <Row label="열량" value={`${meal.nutrition.calories}kcal`} />
          </dl>
          {meal.micros && (
            <details className="mt-4">
              <summary className="min-h-12 cursor-pointer py-2 font-bold underline">비타민·미네랄 보기</summary>
              <dl className="mt-2 space-y-2">
                {MICRO_LABELS.map(({ key, label, unit }) => (
                  <Row key={key} label={label} value={`약 ${meal.micros![key].toLocaleString('ko-KR')}${unit}`} />
                ))}
              </dl>
            </details>
          )}
        </section>
      ))}

      <p className="text-base leading-relaxed text-ink">
        AI가 사진을 보고 추정한 값이라 실제와 다를 수 있습니다.
        {advice && ` 필요한 단백질은 몸무게 1kg에 ${PROTEIN_PER_KG}g으로 계산했습니다(대한노인병학회·한국영양학회의 노인 권고 기준).`}
      </p>
      <div className="space-y-4">
        <BigButton onClick={onMore}>사진 더 넣기</BigButton>
        <BigButton plain onClick={onFinish}>
          마치기
        </BigButton>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <dt>{label}</dt>
      <dd className="font-bold whitespace-nowrap">{value}</dd>
    </div>
  );
}
