// 대시보드: 신규 환자 카드 목록. 누르면 환자 상세가 열림

import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { ageGender } from '../lib/birth';
import { NEW_PATIENT_DAYS, needsConstitution } from '../lib/careList';
import type { Patient } from '../lib/types';

const monthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

export function NewPatientsCard({ patients }: { patients: Patient[] }) {
  return (
    <section aria-live="polite" className="bg-white border border-border rounded-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <UserPlus size={18} className="text-navy" />
        <h2 className="text-lg font-medium text-ink">신규 환자</h2>
        {patients.length > 0 && <span className="text-sm text-muted">{patients.length}명</span>}
        <span className="ml-auto text-xs text-muted">최근 {NEW_PATIENT_DAYS}일</span>
      </div>

      {patients.length === 0 ? (
        <p className="pt-4 text-sm text-muted">새로 등록된 환자가 없습니다. QR로 식단이나 인바디를 올리면 바로 나타납니다.</p>
      ) : (
        <ul className="mt-4 grid max-h-96 grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-4">
          {patients.map((patient) => (
            <li key={patient.id}>
              <Link
                to={`/patients/${patient.id}`}
                className="block h-full rounded-lg border border-border p-4 transition-colors hover:border-navy"
              >
                <p className="truncate text-base font-bold text-ink">{patient.name}</p>
                <p className="mt-1 text-sm text-ink">{ageGender(patient)}</p>
                <p className="mt-0.5 text-sm text-ink">
                  {patient.height}cm, {patient.weight}kg
                </p>
                <p className="mt-2 text-xs text-muted">
                  {monthDay(patient.registeredAt)} {patient.registeredBy === 'qr' ? 'QR 등록' : '등록'}
                </p>
                <p className={`mt-1 text-xs font-medium ${needsConstitution(patient) ? 'text-apricot' : 'text-muted'}`}>
                  {needsConstitution(patient) ? `${patient.gender ? '' : '성별, '}체질 입력 필요` : patient.constitution}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
