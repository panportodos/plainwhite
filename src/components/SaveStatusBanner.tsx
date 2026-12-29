// 서버에 저장하지 못했을 때만 보이는 안내

import { flushChanges, useSaveStatus } from '../lib/clinicStorage';

export function SaveStatusBanner() {
  if (useSaveStatus() !== 'error') return null;
  return (
    <div role="alert" className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-8 py-3 bg-pink text-white text-sm">
      <span>아직 서버에 저장하지 못한 기록이 있습니다. 이 창을 닫지 마세요. 연결되면 자동으로 저장합니다.</span>
      <button type="button" onClick={() => void flushChanges()} className="px-3 py-1 bg-white text-ink rounded-lg">
        지금 다시 시도
      </button>
    </div>
  );
}
