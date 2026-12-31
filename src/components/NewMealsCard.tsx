// 대시보드: 환자가 QR로 새로 입력한 식단. 누르면 그 환자의 그날 식단이 열림

import { Link } from 'react-router-dom';
import { Camera, ChevronRight, ExternalLink } from 'lucide-react';
import { currentServer } from '../lib/clinicStorage';
import { demoIntakeUrl, type IntakeStatus } from '../lib/mealIntake';
import type { NewMealGroup } from '../lib/newMeals';

const STATUS: Record<IntakeStatus, { text: string; dot: string }> = {
  live: { text: '실시간', dot: 'bg-diet-good' },
  connecting: { text: '연결 중', dot: 'bg-apricot' },
  offline: { text: '연결 끊김, 다시 연결 중', dot: 'bg-pink' },
};

const time = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const monthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
const sum = (group: NewMealGroup, key: 'protein' | 'carbs' | 'fat') =>
  Math.round(group.meals.reduce((total, m) => total + m.nutrition[key], 0));

export function NewMealsCard({ groups, status, onOpen }: {
  groups: NewMealGroup[];
  status: IntakeStatus;
  onOpen: (group: NewMealGroup) => void;
}) {
  return (
    <section
      aria-live="polite"
      className={`bg-white border rounded-card p-4 sm:p-6 ${groups.length > 0 ? 'border-apricot' : 'border-border'}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Camera size={18} className="text-navy" />
        <h2 className="text-lg font-medium text-ink">새로 입력된 식단</h2>
        {groups.length > 0 && <span className="text-sm text-muted">{groups.length}건</span>}
        <span className="ml-auto flex items-center gap-1.5 text-xs text-muted">
          <span aria-hidden="true" className={`w-2 h-2 rounded-full ${STATUS[status].dot}`} />
          {STATUS[status].text}
        </span>
      </div>

      {groups.length === 0 ? (
        <p className="py-4 text-sm text-muted">새로 입력된 식단이 없습니다. 환자가 입력하면 바로 나타납니다.</p>
      ) : (
        <ul className="@container mt-2 divide-y divide-border">
          {groups.map((group) => (
            <li key={group.key}>
              <Link
                to={`/patients/${group.patient.id}/diet?date=${group.date}`}
                onClick={() => onOpen(group)}
                className="flex items-center gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-surface transition-colors"
              >
                <img src={group.meals[0].imageUrl} alt="" className="w-16 h-16 object-cover rounded-lg shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold text-ink">
                    {group.patient.name}
                    <span className="ml-2 text-xs font-normal text-muted">{group.patient.age}세</span>
                    {group.patient.registeredBy === 'qr' && !group.patient.constitution && (
                      <span className="ml-2 text-xs font-medium text-apricot">새 환자</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-ink">
                    {monthDay(group.date)} {[...new Set(group.meals.map((m) => m.mealType))].join(', ')}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    탄수화물 {sum(group, 'carbs')}g, 단백질 {sum(group, 'protein')}g, 지방 {sum(group, 'fat')}g
                  </p>
                </div>
                <span className="hidden @md:block shrink-0 text-xs text-muted">{time(group.lastAt)} 입력</span>
                <ChevronRight size={16} className="text-muted shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!currentServer() ? (
        <a
          href={demoIntakeUrl('meal')}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center gap-1 text-sm text-ink underline"
        >
          환자 입력 화면 열어 보기 <ExternalLink size={14} />
        </a>
      ) : (
        <Link to="/settings?tab=intake" className="mt-1 inline-block text-sm text-ink underline">
          식단 분석 QR 보기
        </Link>
      )}
    </section>
  );
}
