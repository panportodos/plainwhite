// 대시보드: 데스크에서 종이를 찍어 새로 올린 인바디 검사. 누르면 환자 상세가 열림

import { Link } from 'react-router-dom';
import { Activity, ChevronRight, ExternalLink } from 'lucide-react';
import { ageGender } from '../lib/birth';
import { currentServer } from '../lib/clinicStorage';
import { demoIntakeUrl, type IntakeStatus } from '../lib/mealIntake';
import type { NewInbody } from '../lib/newInbody';

const monthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

function Value({ label, value, before, unit }: { label: string; value: number; before?: number; unit: string }) {
  const diff = before === undefined ? null : Math.round((value - before) * 10) / 10;
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm font-medium text-ink">
        {value}
        {unit}
        {diff !== null && (
          <span className="ml-1 text-xs font-normal text-muted">
            {diff > 0 ? `+${diff}` : diff === 0 ? '변화 없음' : diff}
          </span>
        )}
      </dd>
    </div>
  );
}

export function NewInbodyCard({ items, status, onOpen }: {
  items: NewInbody[];
  status: IntakeStatus;
  onOpen: (item: NewInbody) => void;
}) {
  return (
    <section
      aria-live="polite"
      className={`bg-white border rounded-card p-4 sm:p-6 ${items.length > 0 ? 'border-apricot' : 'border-border'}`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Activity size={18} className="text-navy" />
        <h2 className="text-lg font-medium text-ink">새로 입력된 인바디</h2>
        {items.length > 0 && <span className="text-sm text-muted">{items.length}건</span>}
        {status === 'offline' && <span className="ml-auto text-xs text-pink">연결 끊김, 다시 연결 중</span>}
      </div>

      {items.length === 0 ? (
        <p className="py-4 text-sm text-muted">새로 입력된 인바디가 없습니다. 데스크에서 종이를 찍어 올리면 바로 나타납니다.</p>
      ) : (
        <ul className="@container mt-2 divide-y divide-border">
          {items.map((item) => {
            const { record, patient, previous } = item;
            return (
              <li key={record.id}>
                <Link
                  to={`/patients/${patient.id}`}
                  onClick={() => onOpen(item)}
                  className="flex items-center gap-4 py-3 -mx-2 px-2 rounded-lg hover:bg-surface transition-colors"
                >
                  <div className="min-w-0 flex-1 @xl:flex @xl:items-center @xl:gap-6">
                    <div className="@xl:w-44 shrink-0">
                      <p className="text-base font-bold text-ink">
                        {patient.name}
                        <span className="ml-2 text-xs font-normal text-muted">{ageGender(patient)}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">{monthDay(record.testedAt)} 검사</p>
                    </div>
                    <dl className="mt-2 @xl:mt-0 flex-1 grid grid-cols-2 @md:grid-cols-4 gap-x-4 gap-y-2">
                      <Value label="체중" value={record.weight} before={previous?.weight} unit="kg" />
                      <Value label="골격근량" value={record.skeletalMuscle} before={previous?.skeletalMuscle} unit="kg" />
                      <Value label="단백질" value={record.protein} before={previous?.protein} unit="kg" />
                      <Value label="체지방률" value={record.bodyFatPercent} before={previous?.bodyFatPercent} unit="%" />
                    </dl>
                  </div>
                  <ChevronRight size={16} className="text-muted shrink-0" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {!currentServer() ? (
        <a
          href={demoIntakeUrl('inbody')}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center gap-1 text-sm text-ink underline"
        >
          인바디 촬영 화면 열어 보기 <ExternalLink size={14} />
        </a>
      ) : (
        <Link to="/settings?tab=intake" className="mt-1 inline-block text-sm text-ink underline">
          인바디 QR 보기
        </Link>
      )}
    </section>
  );
}
