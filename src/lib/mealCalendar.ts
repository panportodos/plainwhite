// 식단 달력에 쓰는 날짜 계산. 달은 'YYYY-MM', 날은 'YYYY-MM-DD'

export function addMonths(month: string, amount: number): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1 + amount, 1)).toISOString().slice(0, 7);
}

// 일요일부터 시작하는 달력 칸. 그 달이 아닌 앞뒤 칸은 null
export function monthCells(month: string): (string | null)[] {
  const [year, m] = month.split('-').map(Number);
  const blanks = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(blanks).fill(null);
  for (let day = 1; day <= days; day++) cells.push(`${month}-${String(day).padStart(2, '0')}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function monthDay(date: string): string {
  const [, month, day] = date.slice(0, 10).split('-').map(Number);
  return `${month}월 ${day}일`;
}

export function groupByDay<T extends { recordedAt: string }>(meals: T[]): Map<string, T[]> {
  const days = new Map<string, T[]>();
  for (const meal of [...meals].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))) {
    const date = meal.recordedAt.slice(0, 10);
    days.set(date, [...(days.get(date) ?? []), meal]);
  }
  return days;
}
