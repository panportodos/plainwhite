// 저장한 식단의 날짜, 시각, 끼니, 인원을 고치는 칸

import { useState } from 'react';
import { applyMealEdit, rescaleNutrition } from '../lib/mealEdit';
import { guessMealType, MEAL_HOUR, MEAL_TYPES, type MealType } from '../lib/mealTime';
import type { MealRecord } from '../lib/types';

const FIELD = 'w-full px-2 py-2 border border-field rounded-lg text-sm text-ink';
const MAX_PEOPLE = 8;

export function MealEditForm({
  record,
  today,
  onSave,
  onCancel,
}: {
  record: MealRecord;
  today: string;
  onSave: (record: MealRecord) => void;
  onCancel: () => void;
}) {
  const oldPeople = record.people ?? 1;
  const [date, setDate] = useState(record.recordedAt.slice(0, 10));
  const [time, setTime] = useState(record.recordedAt.slice(11, 16));
  const [mealType, setMealType] = useState<MealType>(record.mealType);
  const [typeChosen, setTypeChosen] = useState(false); // 끼니를 직접 고른 뒤에는 시각을 바꿔도 그대로 둠
  const [people, setPeople] = useState(oldPeople);
  const [rescale, setRescale] = useState(true);

  const error = !date || !time ? '날짜와 시간을 넣어 주세요.' : date > today ? '오늘보다 뒤의 날짜는 넣을 수 없습니다.' : '';
  const preview = people !== oldPeople ? rescaleNutrition(record, people) : null;

  const changeTime = (next: string) => {
    setTime(next);
    if (next && !typeChosen) setMealType(guessMealType(new Date(`2000-01-01T${next}:00`)));
  };
  const changeType = (next: MealType) => {
    // 시각이 끼니의 기본 시각 그대로면 새 끼니의 기본 시각으로 바꿈
    if (time === `${MEAL_HOUR[mealType]}:00`) setTime(`${MEAL_HOUR[next]}:00`);
    setMealType(next);
    setTypeChosen(true);
  };

  return (
    <form
      className="mt-3 border-t border-border pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!error) onSave(applyMealEdit(record, { date, time, mealType, people, rescale }));
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-muted">
          날짜
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={`mt-1 ${FIELD}`} />
        </label>
        <label className="text-xs text-muted">
          시간
          <input type="time" value={time} onChange={(e) => changeTime(e.target.value)} className={`mt-1 ${FIELD}`} />
        </label>
        <label className="text-xs text-muted">
          끼니
          <select value={mealType} onChange={(e) => changeType(e.target.value as MealType)} className={`mt-1 ${FIELD}`}>
            {MEAL_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          함께 먹은 인원
          <select value={people} onChange={(e) => setPeople(Number(e.target.value))} className={`mt-1 ${FIELD}`}>
            {Array.from({ length: Math.max(MAX_PEOPLE, oldPeople) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? '혼자' : `${n}명`}
              </option>
            ))}
          </select>
        </label>
      </div>
      {preview && (
        <label className="mt-3 flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" checked={rescale} onChange={(e) => setRescale(e.target.checked)} className="mt-0.5 accent-navy" />
          <span>
            영양소도 {people}명 기준으로 바꾸기
            <span className="block text-xs text-muted">
              단백질 {record.nutrition.protein}g → {preview.nutrition.protein}g, 열량 {record.nutrition.calories} →{' '}
              {preview.nutrition.calories}kcal. 밥처럼 각자 먹은 음식도 같은 비율로 바뀝니다.
            </span>
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-pink">
          {error}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 border border-field rounded-lg text-sm text-ink">
          취소
        </button>
        <button type="submit" disabled={!!error} className="px-4 py-2 bg-navy text-white rounded-lg text-sm disabled:opacity-40">
          저장
        </button>
      </div>
    </form>
  );
}
