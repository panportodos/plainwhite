// 식단 접수: 환자가 대기실 QR로 보낸 식단이 실시간으로 나타나는 화면

import { useEffect, useMemo, useState } from 'react';
import { Topbar } from '../components/Topbar';
import { IntakeQr } from '../components/IntakeQr';
import { VisitCard } from '../components/VisitCard';
import { isDemoAccount, keepSessionForLiveScreen } from '../lib/auth';
import { flushChanges } from '../lib/clinicStorage';
import { makeThumbnail } from '../lib/mealPhotoAnalysis';
import { groupByVisit, type VisitGroup } from '../lib/mealSubmission';
import { useMealInbox, type InboxStatus } from '../lib/mealInbox';
import { getAllPatients, getMealRecords, saveMealRecord } from '../lib/storage';
import { todayString } from '../lib/careList';

const STATUS: Record<InboxStatus, { text: string; dot: string }> = {
  live: { text: '실시간으로 받는 중', dot: 'bg-diet-good' },
  connecting: { text: '연결하는 중', dot: 'bg-apricot' },
  offline: { text: '연결이 끊겼습니다. 다시 연결하고 있습니다', dot: 'bg-pink' },
};

export function MealInbox() {
  return (
    <div>
      <Topbar title="식단 접수" subtitle="환자가 QR로 보낸 식단이 바로 나타납니다" />
      <div className="p-4 sm:p-8 max-w-[1200px]">
        {isDemoAccount() ? (
          <p className="bg-white rounded-card border border-border p-4 sm:p-6 text-sm text-ink">
            식단 접수는 회원가입한 한의원 계정에서 쓸 수 있습니다. 예시 계정은 누구나 볼 수 있어 환자 식단을 받지 않습니다.
          </p>
        ) : (
          <LiveInbox />
        )}
      </div>
    </div>
  );
}

function LiveInbox() {
  const { items, status, remove } = useMealInbox();
  const [openedAt] = useState(() => new Date().toISOString());
  const patients = useMemo(() => getAllPatients(), []);
  useEffect(() => keepSessionForLiveScreen(), []);

  const groups = groupByVisit(items ?? []);
  const today = todayString();
  const older = groups.filter((g) => g.day !== today);

  // 환자 기록에 확실히 저장된 다음에만 접수 목록에서 지움
  const save = async (group: VisitGroup, patientId: string) => {
    const saved = new Set(getMealRecords(patientId).map((m) => m.id));
    for (const { id, meal } of group.items) {
      const recordId = `M-${id}`;
      if (saved.has(recordId)) continue; // 지난번에 저장까지만 된 경우
      const imageUrl = meal.imageUrl && (await shrink(meal.imageUrl));
      saveMealRecord({ ...meal, id: recordId, patientId, imageUrl });
    }
    if (!(await flushChanges())) throw new Error('아직 저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    await remove(group.items.map((i) => i.id));
  };

  const card = (group: VisitGroup) => (
    <VisitCard
      key={group.key}
      group={group}
      patients={patients}
      isNew={Date.parse(group.lastAt) > Date.parse(openedAt)}
      onSave={(patientId) => save(group, patientId)}
      onDelete={() => remove(group.items.map((i) => i.id))}
    />
  );

  return (
    <div className="space-y-6">
      <p role="status" className="flex items-center gap-2 text-sm text-ink">
        <span aria-hidden="true" className={`w-2.5 h-2.5 rounded-full ${STATUS[status].dot}`} />
        {STATUS[status].text}
      </p>

      {items && groups.length === older.length && (
        <p className="bg-white rounded-card border border-border p-6 text-sm text-muted">
          오늘 들어온 식단이 없습니다. 환자가 식단을 보내면 새로고침하지 않아도 여기에 나타납니다.
        </p>
      )}
      {groups.filter((g) => g.day === today).map(card)}

      {older.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-ink">지난 식단 {older.length}명</summary>
          <p className="mt-2 text-xs text-muted">받은 지 7일이 지나면 지워집니다. 남길 식단은 환자 기록에 저장해 주세요.</p>
          <div className="mt-3 space-y-6">
            {older.map((group) => (
              <div key={group.key}>
                <p className="mb-2 text-sm text-muted">{group.day}</p>
                {card(group)}
              </div>
            ))}
          </div>
        </details>
      )}

      <IntakeQr />
    </div>
  );
}

// 환자 기록에는 다른 식단처럼 작은 사진으로 저장
async function shrink(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  return makeThumbnail(new File([blob], 'meal.jpg', { type: 'image/jpeg' }));
}
