// 환자에게 보여주는 결과: 하루 권장량, 부족한 양, 동글단백 포수, 사진별 분석

import { ChevronDown } from 'lucide-react';
import stick from '../assets/donggle-stick.webp';
import { MICRO_LABELS } from '../lib/micros';
import { adviseProtein, PACK_PROTEIN } from '../lib/proteinAdvice';
import type { Person } from '../lib/qrPatient';
import { BigButton } from './BigButton';
import { PageTitle } from './PageTitle';
import { ProteinGraph } from './ProteinGraph';
import type { IntakeMeal } from './intake';

export function MealResult({ person, age, meals, onMore, onFinish }: {
  person: Person;
  age: number;
  meals: IntakeMeal[];
  onMore: () => void;
  onFinish: () => void;
}) {
  const advice = adviseProtein(person.weight, age, meals);
  const rest = advice.shortage - advice.packs * PACK_PROTEIN;
  const sorted = [...meals].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));

  return (
    <div className="space-y-8">
      <PageTitle>{person.name} 님의 결과</PageTitle>

      <section className="space-y-3">
        <div className="rounded-card border border-border p-5">
          {advice.perDay !== null && (
            <>
              <p className="text-lg text-muted">이렇게 세 끼 드시면 단백질</p>
              <p className="mt-1 text-5xl font-bold tracking-tight text-ink">
                {advice.perDay}
                <span className="ml-1 text-2xl font-semibold">g</span>
              </p>
              <div className="mt-6 mb-5">
                <ProteinGraph perDay={advice.perDay} target={advice.target} />
              </div>
            </>
          )}
          <dl className="divide-y divide-border text-lg">
            <Row label="하루에 필요한 양" value={`${advice.target}g`} />
            {advice.shortage > 0 && <Row label="부족한 양" value={`${advice.shortage}g`} />}
          </dl>
        </div>
        {advice.packs > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-card border border-border p-5">
            <div>
              <p className="text-lg font-semibold text-ink">동글단백</p>
              <p className="mt-1 text-5xl font-bold tracking-tight whitespace-nowrap text-ink">
                +{advice.packs}
                <span className="ml-1 text-2xl font-semibold">포</span>
              </p>
              <p className="mt-3 text-base text-muted">단백질 {advice.packs * PACK_PROTEIN}g</p>
              {rest > 0 && <p className="text-base text-muted">나머지 {rest}g은 음식으로</p>}
            </div>
            <div aria-hidden="true" className="flex shrink-0">
              {Array.from({ length: advice.packs }, (_, i) => (
                <img key={i} src={stick} alt="" width={240} height={713} className="h-44 w-auto" />
              ))}
            </div>
          </div>
        )}
      </section>

      {sorted.map((meal) => (
        <section key={meal.key} className="overflow-hidden rounded-card border border-border text-lg text-ink">
          <img src={meal.imageUrl} alt="" className="h-44 w-full object-cover" />
          <div className="p-5">
            <h2 className="text-2xl">
              {Number(meal.recordedAt.slice(5, 7))}월 {Number(meal.recordedAt.slice(8, 10))}일 {meal.mealType}
            </h2>
            <ul className="mt-3 space-y-2">
              {(meal.aiFoods ?? []).map((food, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span>{food.name}</span>
                  <span className="text-base text-muted">{food.amount}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-5">
              <Cell label="단백질" value={`${meal.nutrition.protein}g`} />
              <Cell label="탄수화물" value={`${meal.nutrition.carbs}g`} />
              <Cell label="지방" value={`${meal.nutrition.fat}g`} />
              <Cell label="열량" value={`${meal.nutrition.calories}kcal`} />
            </dl>
            {meal.micros && (
              <details className="group mt-5 border-t border-border pt-2">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
                  비타민·미네랄
                  <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <dl className="divide-y divide-border">
                  {MICRO_LABELS.map(({ key, label, unit }) => (
                    <Row key={key} label={label} value={`약 ${meal.micros![key].toLocaleString('ko-KR')}${unit}`} />
                  ))}
                </dl>
              </details>
            )}
          </div>
        </section>
      ))}

      <div className="space-y-3">
        <BigButton onClick={onMore}>사진 더 넣기</BigButton>
        <BigButton plain onClick={onFinish}>
          마치기
        </BigButton>
      </div>
      <p className="text-sm leading-relaxed text-muted">
        AI가 사진을 보고 추정한 값이라 실제와 다를 수 있습니다. 필요한 단백질은 나이에 맞춰 몸무게 1kg에 {advice.perKg.toFixed(2)}g으로 계산했습니다.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-3 last:pb-0">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold whitespace-nowrap text-ink">{value}</dd>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-base text-muted">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold">{value}</dd>
    </div>
  );
}
