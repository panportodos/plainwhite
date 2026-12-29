// 대시보드의 환자 목록 카드 3개

import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, HeartPulse, TrendingUp, Utensils } from 'lucide-react';
import { ConstitutionBadge } from './ConstitutionBadge';
import {
  LOW_PROTEIN_PERCENT,
  RECENT_MEAL_DAYS,
  RETEST_DAYS,
  type CareItem,
  type ImprovedItem,
  type LowProteinItem,
} from '../lib/careList';
import type { Patient } from '../lib/types';

const formatDate = (date: string) => date.split('-').map(Number).join('.');

interface ListCardProps<T> {
  icon: ReactNode;
  title: string;
  description: string;
  items: T[];
  limit: number; // 처음에 보여줄 환자 수
  emptyText: string;
  className?: string;
  renderItem: (item: T) => ReactNode;
}

function ListCard<T extends { patient: Patient }>({
  icon, title, description, items, limit, emptyText, className = '', renderItem,
}: ListCardProps<T>) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, limit);

  return (
    <section className={`bg-white border border-border rounded-card p-4 sm:p-6 ${className}`}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-lg font-medium text-ink">{title}</h2>
        {items.length > 0 && <span className="text-sm text-muted">{items.length}명</span>}
      </div>
      <p className="text-xs text-muted mt-1 mb-3">{description}</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted py-4">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-border">
          {visible.map((item) => <li key={item.patient.id}>{renderItem(item)}</li>)}
        </ul>
      )}
      {items.length > limit && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full mt-2 py-2 text-sm text-muted hover:text-ink"
        >
          {expanded ? '접기' : `${items.length - limit}명 더 보기`}
        </button>
      )}
    </section>
  );
}

// 환자 한 줄: 누르면 to 화면으로 이동
function PatientRow({ patient, to, children, value }: {
  patient: Patient; to: string; children: ReactNode; value?: ReactNode;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-surface transition-colors">
      <div className="shrink-0"><ConstitutionBadge constitution={patient.constitution} /></div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-ink">
          {patient.name}
          <span className="text-xs text-muted font-normal ml-2">{patient.age}세 · {patient.gender}</span>
        </div>
        <div className="text-xs text-muted mt-1">{children}</div>
      </div>
      {value && <div className="shrink-0 text-right">{value}</div>}
      <ChevronRight size={16} className="text-muted shrink-0" />
    </Link>
  );
}

export function CareListCard({ items, className }: { items: CareItem[]; className?: string }) {
  return (
    <ListCard
      className={className}
      icon={<HeartPulse size={18} className="text-navy" />}
      title="오늘 챙길 환자"
      description={`지난 검사보다 근육량이 줄었거나, 검사한 지 ${RETEST_DAYS}일이 지난 환자입니다. 복용을 중단한 환자는 뺍니다.`}
      items={items}
      limit={5}
      emptyText="지금 챙길 환자가 없습니다."
      renderItem={({ patient, muscleLoss, lastTestDate, daysSinceTest, needsTest }) => (
        <PatientRow patient={patient} to={`/patients/${patient.id}`}>
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {muscleLoss !== null && (
              <span className="text-pink font-medium">근육량 {muscleLoss.toFixed(1)}kg 감소</span>
            )}
            {lastTestDate === null ? (
              <span className="text-ink">인바디 검사 기록 없음</span>
            ) : (
              <span className={needsTest ? 'text-ink' : ''}>
                {needsTest ? '재검사 필요 · ' : ''}마지막 검사 {daysSinceTest ? `${daysSinceTest}일 전` : '오늘'}
              </span>
            )}
          </span>
        </PatientRow>
      )}
    />
  );
}

export function MostImprovedCard({ items }: { items: ImprovedItem[] }) {
  return (
    <ListCard
      icon={<TrendingUp size={18} className="text-navy" />}
      title="가장 좋아진 환자"
      description="첫 검사와 최근 검사의 골격근량을 비교합니다."
      items={items}
      limit={3}
      emptyText="인바디를 두 번 이상 검사하고 근육량이 늘어난 환자가 아직 없습니다."
      renderItem={({ patient, gain, first, latest, days }) => (
        <PatientRow
          patient={patient}
          to={`/patients/${patient.id}`}
          value={<span className="text-lg font-bold text-green-600">+{gain.toFixed(1)}kg</span>}
        >
          {first.toFixed(1)}kg → {latest.toFixed(1)}kg · {days}일 동안
        </PatientRow>
      )}
    />
  );
}

export function LowProteinCard({ items }: { items: LowProteinItem[] }) {
  return (
    <ListCard
      icon={<Utensils size={18} className="text-navy" />}
      title="단백질 섭취 부족 환자"
      description={`식단을 기록한 최근 ${RECENT_MEAL_DAYS}일의 하루 평균이 목표의 ${LOW_PROTEIN_PERCENT}%보다 낮은 환자입니다. 빠뜨린 끼니가 있으면 실제보다 낮게 나옵니다.`}
      items={items}
      limit={3}
      emptyText="식단 기록이 있는 환자 중 섭취가 부족한 환자가 없습니다."
      renderItem={({ patient, perDay, target, percent, dayCount, mealCount, lastDate }) => (
        <PatientRow
          patient={patient}
          to={`/patients/${patient.id}/diet`}
          value={<span className="text-lg font-bold text-pink">{percent}%</span>}
        >
          하루 {perDay}g / 목표 {target}g · {dayCount}일 {mealCount}끼 ({formatDate(lastDate)}까지)
        </PatientRow>
      )}
    />
  );
}
