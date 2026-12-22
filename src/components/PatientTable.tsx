// 환자 테이블 컴포넌트

import { useNavigate } from 'react-router-dom';
import type { InbodyRecord, Patient } from '../lib/types';
import { STATUS_STYLES } from '../lib/constants';
import { ArrowUp, ArrowDown, Minus } from 'lucide-react';

interface PatientTableProps {
  patients: Patient[];
  inbodyRecords: InbodyRecord[];
}

export function PatientTable({ patients, inbodyRecords }: PatientTableProps) {
  const navigate = useNavigate();

  return (
    <div className="bg-white border border-border rounded-card overflow-hidden">
      <table className="w-full">
        <thead className="bg-surface border-b border-border">
          <tr>
            <th className="text-left px-3 sm:px-6 py-3 text-sm font-medium text-ink">환자</th>
            <th className="hidden md:table-cell text-left px-3 sm:px-6 py-3 text-sm font-medium text-ink">복용일수</th>
            <th className="text-left px-3 sm:px-6 py-3 text-sm font-medium text-ink">단백질 (kg)</th>
            <th className="hidden md:table-cell text-left px-3 sm:px-6 py-3 text-sm font-medium text-ink">인바디 점수</th>
            <th className="hidden md:table-cell text-left px-3 sm:px-6 py-3 text-sm font-medium text-ink">최근 검사일</th>
            <th className="text-left px-3 sm:px-6 py-3 text-sm font-medium text-ink">상태</th>
          </tr>
        </thead>
        <tbody>
          {patients.map((patient) => {
            // 이 환자의 인바디 기록 (오래된 순) 중 가장 최근 기록과 그 직전 기록
            const records = inbodyRecords
              .filter((r) => r.patientId === patient.id)
              .sort((a, b) => a.testedAt.localeCompare(b.testedAt));
            const latest = records.at(-1);
            const previous = records.at(-2);

            // 직전 검사와 비교한 단백질 변화 (비교할 기록이 없으면 표시 안 함)
            const proteinDiff = latest && previous ? latest.protein - previous.protein : null;
            const proteinTrend =
              proteinDiff === null ? null : proteinDiff > 0 ? 'up' : proteinDiff < 0 ? 'down' : 'neutral';

            // 기록이 없으면 "-"
            const proteinValue = latest ? latest.protein.toFixed(1) : '-';
            const inbodyScore = latest ? latest.score : '-';
            const lastTestDate = latest ? new Date(latest.testedAt).toLocaleDateString('ko-KR') : '-';

            const statusStyle = STATUS_STYLES[patient.status];

            return (
              <tr
                key={patient.id}
                onClick={() => navigate(`/patients/${patient.id}`)}
                className="border-b border-border hover:bg-surface cursor-pointer transition-colors"
              >
                <td className="px-3 sm:px-6 py-4">
                  <div className="text-sm font-medium text-ink">
                    {patient.name}
                    {latest?.isRandom && (
                      <span className="ml-1.5 whitespace-nowrap text-[11px] font-normal px-1.5 py-0.5 rounded bg-pink/10 text-pink">
                        랜덤 기록
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted mt-0.5">{patient.age}세 · {patient.gender}</div>
                  {/* 휴대폰에서는 숨긴 칸의 내용을 이름 아래에 표시 */}
                  <div className="md:hidden text-xs text-muted mt-0.5">
                    {patient.takingDays}일 복용 · 인바디 {latest ? `${inbodyScore}점` : '-'}
                  </div>
                  <div className="md:hidden text-xs text-muted mt-0.5">검사 {lastTestDate}</div>
                </td>
                <td className="hidden md:table-cell px-3 sm:px-6 py-4">
                  <div className="text-sm text-ink">{patient.takingDays}일</div>
                </td>
                <td className="px-3 sm:px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink">{proteinValue}</span>
                    {proteinTrend === 'up' && (
                      <ArrowUp size={14} className="text-green-600" />
                    )}
                    {proteinTrend === 'down' && (
                      <ArrowDown size={14} className="text-red-600" />
                    )}
                    {proteinTrend === 'neutral' && (
                      <Minus size={14} className="text-muted" />
                    )}
                  </div>
                </td>
                <td className="hidden md:table-cell px-3 sm:px-6 py-4">
                  <div className="text-sm text-ink">{inbodyScore}</div>
                </td>
                <td className="hidden md:table-cell px-3 sm:px-6 py-4">
                  <div className="text-sm text-muted">{lastTestDate}</div>
                </td>
                <td className="px-3 sm:px-6 py-4">
                  <span
                    className="inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-md text-xs font-medium"
                    style={{
                      backgroundColor: statusStyle.bg,
                      color: statusStyle.text,
                    }}
                  >
                    {statusStyle.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
