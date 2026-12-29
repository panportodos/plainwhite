// 접수번호 하나가 보낸 식단: 사진, 음식 목록, 환자 기록에 저장

import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { FoodList } from './FoodList';
import { MicroList } from './MicroList';
import { VISIT_FIELD } from '../lib/visitField';
import type { VisitGroup } from '../lib/mealSubmission';
import type { Patient } from '../lib/types';

const time = (iso: string) => new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
const monthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

export function VisitCard({
  group,
  patients,
  isNew,
  onSave,
  onDelete,
}: {
  group: VisitGroup;
  patients: Patient[];
  isNew: boolean;
  onSave: (patientId: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [patientId, setPatientId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const total = Math.round(group.items.reduce((sum, i) => sum + i.meal.nutrition.protein, 0) * 10) / 10;

  return (
    <article className={`bg-white rounded-card border p-4 sm:p-6 ${isNew ? 'border-apricot' : 'border-border'}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-xl font-bold text-ink">
          {VISIT_FIELD.label} {group.visit}
          {isNew && <span className="ml-2 align-middle text-xs font-medium text-apricot">새로 도착</span>}
        </h3>
        <p className="text-sm text-muted">
          {time(group.lastAt)} 도착, 식단 {group.items.length}건, 단백질 합계{' '}
          <strong className="text-apricot">{total}g</strong>
        </p>
      </div>

      <ul className="mt-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
        {group.items.map(({ id, meal }) => (
          <li key={id} className="flex flex-col sm:flex-row gap-4 border-t border-border pt-4">
            {meal.imageUrl && (
              <a href={meal.imageUrl} download={`식단-${group.visit}.jpg`} title="사진 내려받기" className="shrink-0">
                <img src={meal.imageUrl} alt={`${meal.foodName} 사진`} className="w-full sm:w-44 h-44 object-cover rounded-lg" />
              </a>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">
                {monthDay(meal.recordedAt)} {meal.mealType}
                {(meal.people ?? 1) > 1 && `, ${meal.people}명 중 1인분`}
              </p>
              <p className="text-lg font-bold text-ink">단백질 {meal.nutrition.protein}g</p>
              <p className="text-xs text-muted">
                {meal.nutrition.calories}kcal, 탄수화물 {meal.nutrition.carbs}g, 지방 {meal.nutrition.fat}g
              </p>
              <div className="mt-1">
                <FoodList foods={meal.aiFoods ?? []} />
              </div>
              <MicroList micros={meal.micros} />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <select
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
          aria-label="저장할 환자"
          className="min-w-0 max-w-full px-3 py-2 border border-border rounded-lg text-sm"
        >
          <option value="">환자 고르기</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.chartNumber})
            </option>
          ))}
        </select>
        <button
          onClick={() => void run(() => onSave(patientId))}
          disabled={!patientId || busy}
          className="flex items-center gap-2 px-4 py-2 bg-navy text-white rounded-lg text-sm disabled:opacity-40"
        >
          <Check size={16} /> 환자 기록에 저장
        </button>
        <button
          onClick={() => window.confirm('이 접수번호가 보낸 식단을 지울까요?') && void run(onDelete)}
          disabled={busy}
          className="ml-auto flex items-center gap-1 px-3 py-2 text-sm text-muted hover:text-pink"
        >
          <Trash2 size={16} /> 지우기
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-pink">{error}</p>}
    </article>
  );
}
