// 음식 이름, 양, 단백질을 한 줄에 하나씩 보여주는 목록

export function FoodList({ foods }: { foods: { name: string; amount: string; protein: number }[] }) {
  return (
    <ul className="divide-y divide-border">
      {foods.map((food, i) => (
        <li key={i} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
          <span className="min-w-0 text-ink">
            {food.name} <span className="text-xs text-muted">{food.amount}</span>
          </span>
          <span className="shrink-0 text-xs text-muted">단백질 {food.protein}g</span>
        </li>
      ))}
    </ul>
  );
}
