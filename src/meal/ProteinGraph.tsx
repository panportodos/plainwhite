// 하루 단백질을 인바디 결과지처럼 부족, 보통, 충족 세 구간의 막대로 보여줌

import { NORMAL_FROM, proteinLevel, type ProteinLevel } from '../lib/proteinAdvice';

const LEVELS: { level: ProteinLevel; bar: string; text: string }[] = [
  { level: '부족', bar: 'bg-pink', text: 'text-pink' },
  { level: '보통', bar: 'bg-apricot', text: 'text-apricot' },
  { level: '충족', bar: 'bg-diet-good', text: 'text-diet-good' },
];

export function ProteinGraph({ perDay, target }: { perDay: number; target: number }) {
  const { level, length } = proteinLevel(perDay, target);
  const now = LEVELS.find((l) => l.level === level)!;

  return (
    <div role="img" aria-label={`하루 단백질 ${perDay}g, 필요한 양 ${target}g, ${level}`}>
      <div className="grid grid-cols-3 gap-1 text-center text-lg">
        {LEVELS.map((l) => (
          <span key={l.level} className={l.level === level ? `font-bold ${l.text}` : 'text-muted'}>
            {l.level}
          </span>
        ))}
      </div>
      <div className="relative mt-2.5">
        <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-full">
          {LEVELS.map((l, i) => (
            <span key={l.level} className="h-3.5 bg-border">
              <span
                className={`block h-full ${now.bar}`}
                style={{ width: `${Math.min(1, Math.max(0, length * 3 - i)) * 100}%` }}
              />
            </span>
          ))}
        </div>
        <span
          className={`absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-md ${now.bar}`}
          style={{ left: `clamp(10px, ${length * 100}%, calc(100% - 10px))` }}
        />
      </div>
      <div className="relative mt-2.5 text-sm text-muted">
        <span className="invisible">0</span>
        <span className="absolute left-1/3 -translate-x-1/2">{Math.round(target * NORMAL_FROM)}g</span>
        <span className="absolute left-2/3 -translate-x-1/2">{target}g</span>
      </div>
    </div>
  );
}
