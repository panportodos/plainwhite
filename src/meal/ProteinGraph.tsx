// 하루 단백질을 인바디 결과지처럼 부족, 보통, 충족 세 구간의 막대로 보여줌

import { NORMAL_FROM, proteinLevel, type ProteinLevel } from '../lib/proteinAdvice';

const LEVELS: { level: ProteinLevel; color: string }[] = [
  { level: '부족', color: 'bg-pink' },
  { level: '보통', color: 'bg-apricot' },
  { level: '충족', color: 'bg-diet-good' },
];

export function ProteinGraph({ perDay, target }: { perDay: number; target: number }) {
  const { level, length } = proteinLevel(perDay, target);
  const color = LEVELS.find((l) => l.level === level)!.color;

  return (
    <div role="img" aria-label={`하루 단백질 ${perDay}g, 필요한 양 ${target}g, ${level}`} className="pt-2 text-ink">
      <div className="grid grid-cols-3 text-center text-2xl font-bold">
        {LEVELS.map((l) => (
          <span key={l.level} className={`rounded-t-lg py-2 ${l.level === level ? `${l.color} text-white` : 'text-muted'}`}>
            {l.level}
          </span>
        ))}
      </div>
      <div className="relative h-14 border-2 border-ink">
        <div className={`absolute inset-y-2 left-0 ${color}`} style={{ width: `${length * 100}%` }} />
        <span className="absolute inset-y-0 left-1/3 border-l-2 border-ink" />
        <span className="absolute inset-y-0 left-2/3 border-l-2 border-ink" />
      </div>
      <div className="relative mt-1 h-8 text-xl">
        <span className="absolute left-1/3 -translate-x-1/2">{Math.round(target * NORMAL_FROM)}g</span>
        <span className="absolute left-2/3 -translate-x-1/2">{target}g</span>
      </div>
    </div>
  );
}
