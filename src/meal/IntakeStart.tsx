// 환자용 첫 단계: 접수번호와 동의. 동의해야 사진을 넣을 수 있음

import { useState } from 'react';
import { VISIT_FIELD } from '../lib/visitField';

export function IntakeStart({ clinicName, onStart }: { clinicName: string; onStart: (visit: string) => void }) {
  const [visit, setVisit] = useState('');
  const [agreed, setAgreed] = useState(false);
  const ready = visit.trim() !== '' && agreed;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onStart(visit.trim());
      }}
      className="bg-white rounded-lg border border-apricot p-4 sm:p-6"
    >
      <label className="block">
        <span className="text-sm font-bold text-ink">{VISIT_FIELD.label}</span>
        <input
          value={visit}
          onChange={(e) => setVisit(e.target.value)}
          maxLength={20}
          autoComplete="off"
          placeholder={VISIT_FIELD.placeholder}
          className="mt-2 block w-full px-4 py-3 border border-border rounded-lg text-lg"
        />
      </label>
      <p className="mt-2 text-xs text-muted">{VISIT_FIELD.hint}</p>

      <div className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-muted">
        <p className="text-sm font-bold text-ink">식단 정보 이용 안내</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>보내는 정보: {VISIT_FIELD.label}, 식사 사진, 음식과 영양 분석 결과</li>
          <li>쓰는 목적: {clinicName}의 식단 상담</li>
          <li>보관 기간: 7일 뒤 삭제. 원장님이 진료 기록에 옮긴 내용은 진료 기록으로 보관</li>
          <li>사진은 음식 분석을 위해 해외 AI 서비스(Anthropic)로 전송</li>
          <li>동의하지 않아도 진료는 받을 수 있으며, 식단은 원장님께 직접 말씀하시면 됩니다</li>
        </ul>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="w-5 h-5" />
        위 내용을 읽었고 동의합니다
      </label>
      <button
        type="submit"
        disabled={!ready}
        className="mt-5 w-full px-4 py-3 bg-navy text-white rounded-lg text-sm font-medium disabled:opacity-40"
      >
        식단 사진 넣기
      </button>
    </form>
  );
}
