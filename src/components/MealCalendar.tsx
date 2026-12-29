// 식단 달력: 날마다 먹은 사진과 단백질을 보여주고, 누르면 그날의 기록을 엶

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, groupByDay, monthCells, monthDay } from '../lib/mealCalendar';
import type { MealRecord } from '../lib/types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const NAV_BUTTON = 'p-2 rounded-lg text-muted hover:bg-surface hover:text-ink';

export function MealCalendar({
  meals,
  selected,
  today,
  proteinTarget,
  onSelect,
}: {
  meals: MealRecord[];
  selected: string; // YYYY-MM-DD
  today: string;
  proteinTarget: number;
  onSelect: (date: string) => void;
}) {
  const [month, setMonth] = useState(selected.slice(0, 7));
  // 다른 곳에서 날짜를 바꾸면(옮긴 식단 보기) 그 달로 넘김
  const [shownFor, setShownFor] = useState(selected);
  if (shownFor !== selected) {
    setShownFor(selected);
    setMonth(selected.slice(0, 7));
  }
  const days = useMemo(() => groupByDay(meals), [meals]);
  const [year, monthNumber] = month.split('-').map(Number);

  return (
    <section className="bg-white rounded-card border border-border p-3 sm:p-6" aria-label="식단 달력">
      <div className="flex items-center gap-1 mb-3">
        <h2 className="text-lg font-bold text-ink mr-auto pl-1">
          {year}년 {monthNumber}월
        </h2>
        <button
          onClick={() => {
            onSelect(today);
            setMonth(today.slice(0, 7));
          }}
          className="mr-1 px-3 py-1.5 border border-field rounded-lg text-sm text-ink hover:bg-surface"
        >
          오늘
        </button>
        <button onClick={() => setMonth(addMonths(month, -1))} className={NAV_BUTTON} aria-label="이전 달">
          <ChevronLeft size={18} />
        </button>
        <button onClick={() => setMonth(addMonths(month, 1))} className={NAV_BUTTON} aria-label="다음 달">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs text-muted">
        {WEEKDAYS.map((name) => (
          <span key={name} className="pb-2">
            {name}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {monthCells(month).map((date, i) =>
          date ? (
            <DayCell
              key={date}
              date={date}
              meals={days.get(date) ?? []}
              isSelected={date === selected}
              isToday={date === today}
              proteinTarget={proteinTarget}
              onSelect={onSelect}
            />
          ) : (
            <span key={`blank-${i}`} />
          ),
        )}
      </div>
    </section>
  );
}

function DayCell({
  date,
  meals,
  isSelected,
  isToday,
  proteinTarget,
  onSelect,
}: {
  date: string;
  meals: MealRecord[];
  isSelected: boolean;
  isToday: boolean;
  proteinTarget: number;
  onSelect: (date: string) => void;
}) {
  const protein = Math.round(meals.reduce((sum, m) => sum + m.nutrition.protein, 0));
  const photos = meals.filter((m) => m.imageUrl?.startsWith('data:')).slice(0, 3);
  const types = [...new Set(meals.map((m) => m.mealType))].join('·');
  return (
    <button
      onClick={() => onSelect(date)}
      aria-pressed={isSelected}
      aria-current={isToday ? 'date' : undefined}
      aria-label={`${monthDay(date)}, ${meals.length > 0 ? `식단 ${meals.length}건, 단백질 ${protein}g` : '기록 없음'}`}
      className={`flex min-w-0 flex-col rounded-lg border p-1 sm:p-2 text-left min-h-[76px] sm:min-h-[104px] transition-colors hover:bg-surface ${
        isSelected ? 'border-navy ring-1 ring-navy' : 'border-border'
      }`}
    >
      <span className="flex w-full items-center justify-between">
        <span
          className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs ${
            isToday ? 'bg-navy font-bold text-white' : meals.length > 0 ? 'font-bold text-ink' : 'text-muted'
          }`}
        >
          {Number(date.slice(8))}
        </span>
        {meals.length > 0 && <span className="hidden sm:inline text-[11px] text-muted">{meals.length}건</span>}
      </span>
      {meals.length > 0 && (
        <span className="mt-1 flex w-full flex-1 flex-col justify-between gap-1">
          {photos.length > 0 ? (
            <span className="flex gap-1">
              {photos.map((m, i) => (
                <img
                  key={m.id}
                  src={m.imageUrl}
                  alt=""
                  className={`h-7 w-full sm:h-10 sm:w-10 min-w-0 rounded object-cover ${i > 0 ? 'hidden sm:block' : ''}`}
                />
              ))}
            </span>
          ) : (
            <span className="hidden sm:block truncate text-[11px] text-muted">{types}</span>
          )}
          <span className="block w-full">
            <span className="block truncate text-[11px] text-apricot">
              <span className="hidden sm:inline">단백질 </span>
              {protein}g
            </span>
            <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-surface">
              <span
                className="block h-full rounded-full bg-apricot"
                style={{ width: `${proteinTarget > 0 ? Math.min((protein / proteinTarget) * 100, 100) : 0}%` }}
              />
            </span>
          </span>
        </span>
      )}
    </button>
  );
}
