// 저장한 식단 목록: 사진과 음식 명단을 최근 날짜부터 보여줌

import { Trash2 } from 'lucide-react';
import { FoodList } from '../components/FoodList';
import { MicroList } from '../components/MicroList';
import type { MealRecord } from '../lib/types';

function dateLabel(recordedAt: string): string {
  const [, month, day] = recordedAt.slice(0, 10).split('-').map(Number);
  return `${month}월 ${day}일`;
}

export function SavedMealList({ meals, onDelete }: { meals: MealRecord[]; onDelete: (id: string) => void }) {
  const sorted = [...meals].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  return (
    <ul className="mt-4 space-y-3">
      {sorted.map((meal) => (
        <li key={meal.id} className="bg-white rounded-card border border-border p-4">
          <div className="flex gap-3">
            {meal.imageUrl && (
              <img src={meal.imageUrl} alt={`${meal.foodName} 사진`} className="w-24 h-24 object-cover rounded-lg shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted">
                {dateLabel(meal.recordedAt)} {meal.mealType}
                {(meal.people ?? 1) > 1 && `, ${meal.people}명 중 1인분`}
              </p>
              <p className="mt-1 text-2xl font-bold text-apricot">
                {meal.nutrition.protein}
                <span className="ml-1 text-sm font-medium text-muted">g 단백질</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                열량 {meal.nutrition.calories}kcal
                <br />
                탄수화물 {meal.nutrition.carbs}g, 지방 {meal.nutrition.fat}g
              </p>
            </div>
            <button
              onClick={() => onDelete(meal.id)}
              className="self-start p-1 text-muted hover:text-pink"
              aria-label={`${dateLabel(meal.recordedAt)} ${meal.mealType} 식단 지우기`}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <div className="mt-3 border-t border-border pt-1.5">
            <FoodList foods={meal.aiFoods ?? []} />
          </div>
          <MicroList micros={meal.micros} />
        </li>
      ))}
    </ul>
  );
}
