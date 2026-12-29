// 고른 날의 식단을 보고 더 챙길 것과 줄일 것을 제안하는 카드

import { REFERENCE_SOURCE } from '../lib/nutrition';
import type { EnergyShare, MealAdvice, Suggestion } from '../lib/mealAdvice';

const LEVEL_STYLE: Record<MealAdvice['protein']['level'] | EnergyShare['level'], string> = {
  부족: 'text-pink',
  낮음: 'text-pink',
  높음: 'text-pink',
  보통: 'text-apricot',
  충족: 'text-diet-good',
  적정: 'text-diet-good',
};

export function MealAdviceCard({ dateLabel, advice }: { dateLabel: string; advice: MealAdvice | null }) {
  return (
    <section className="bg-white rounded-card border border-border p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-4">
        <h2 className="text-lg font-bold text-ink">섭취 제안</h2>
        <span className="text-xs text-muted">{dateLabel} 식단 기준</span>
      </div>
      {!advice ? (
        <p className="text-sm text-muted">이 날의 식단을 기록하면 섭취 제안이 나옵니다.</p>
      ) : (
        <>
          <dl className="divide-y divide-border border-y border-border text-sm">
            <Row label="단백질" value={`${advice.protein.grams}g, 목표 ${advice.protein.target}g`} level={advice.protein.level} />
            {advice.shares.map((s) => (
              <Row key={s.key} label={s.label} value={`열량의 ${s.percent}%, 권장 ${s.range[0]}~${s.range[1]}%`} level={s.level} />
            ))}
          </dl>
          <SuggestionList title="더 챙기면 좋은 것" items={advice.more} />
          <SuggestionList title="줄이면 좋은 것" items={advice.less} />
          {advice.more.length === 0 && advice.less.length === 0 && (
            <p className="mt-4 text-sm text-ink">비교한 영양소가 모두 기준에 맞습니다.</p>
          )}
          <div className="mt-5 space-y-1 text-[11px] text-muted">
            {advice.more.some((s) => s.foods?.some((f) => f.fits)) && <p>초록색은 체질 권장 음식입니다.</p>}
            {advice.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
            <p>사진으로 추정한 값입니다. 기준: {REFERENCE_SOURCE.edition}, 단백질은 나이별 목표</p>
          </div>
        </>
      )}
    </section>
  );
}

function Row({ label, value, level }: { label: string; value: string; level: keyof typeof LEVEL_STYLE }) {
  return (
    <div className="flex items-baseline gap-3 py-2.5">
      <dt className="w-16 shrink-0 font-medium text-ink">{label}</dt>
      <dd className="flex flex-1 items-baseline justify-between gap-3">
        <span className="text-muted">{value}</span>
        <span className={`shrink-0 font-bold ${LEVEL_STYLE[level]}`}>{level}</span>
      </dd>
    </div>
  );
}

function SuggestionList({ title, items }: { title: string; items: Suggestion[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-5">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <ul className="mt-2 space-y-3">
        {items.map((item) => (
          <li key={item.key}>
            <p className="text-sm text-ink">
              <span className="font-medium">{item.label}</span>
              <span className="ml-2 text-xs text-muted">{item.reason}</span>
            </p>
            {item.tip && <p className="mt-1 text-sm text-ink">{item.tip}</p>}
            {item.foods && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {item.foods.map((food) => (
                  <span
                    key={food.name}
                    className={`rounded-full px-2.5 py-1 text-xs ${
                      food.fits ? 'bg-diet-good/10 font-medium text-diet-good' : 'border border-border text-ink'
                    }`}
                  >
                    {food.name}
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
