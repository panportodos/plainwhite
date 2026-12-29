// 비타민·미네랄 추정값 목록. 사진으로는 정확히 알 수 없으므로 추정값임을 늘 함께 보여줌

import { MICRO_LABELS } from '../lib/micros';
import type { Micros } from '../../supabase/functions/meal-photo/analysis';

export function MicroList({ micros }: { micros?: Micros }) {
  if (!micros) return null;
  return (
    <section className="mt-3 border-t border-border pt-3">
      <h4 className="text-xs font-bold text-ink">비타민·미네랄 (추정값)</h4>
      <dl className="mt-1.5 grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
        {MICRO_LABELS.map(({ key, label, unit }) => (
          <div key={key} className="flex items-baseline justify-between gap-2">
            <dt className="text-muted">{label}</dt>
            <dd className="whitespace-nowrap text-ink">
              약 {micros[key].toLocaleString('ko-KR')}
              {unit}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-[11px] text-muted">양념과 조리법은 사진에 보이지 않아 실제와 차이가 클 수 있습니다.</p>
    </section>
  );
}
