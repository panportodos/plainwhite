// 환자가 QR로 직접 등록한 경우: 원장님이 성별과 체질을 정하거나, 잘못 등록된 환자를 지움

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { CONSTITUTION_MAP, NO_CONSTITUTION, constitutionFields, type ConstitutionChoice } from '../lib/constants';
import { deletePatient, savePatient } from '../lib/storage';
import type { Patient } from '../lib/types';

const SELECT = 'px-3 py-2 border border-border rounded-lg text-sm';

export function QrPatientCard({ patient, onSaved }: { patient: Patient; onSaved: () => void }) {
  const navigate = useNavigate();
  const [gender, setGender] = useState(patient.gender);
  const [constitution, setConstitution] = useState<ConstitutionChoice | ''>(
    patient.constitutionSkipped ? NO_CONSTITUTION : patient.constitution
  );

  const save = () => {
    if (!constitution) return;
    savePatient({ ...patient, gender, ...constitutionFields(constitution) });
    onSaved();
  };
  const remove = () => {
    if (!window.confirm(`${patient.name} 님과 이 환자의 식단 기록을 모두 지울까요? 되돌릴 수 없습니다.`)) return;
    deletePatient(patient.id);
    navigate('/patients');
  };

  return (
    <section className="mb-6 bg-white border border-apricot rounded-card p-4 sm:p-6">
      <h2 className="text-lg font-medium text-ink">환자가 QR로 직접 등록했습니다</h2>
      <p className="mt-1 text-xs text-muted">성별과 체질을 정해 주세요. 키와 몸무게는 환자가 적은 값입니다.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select aria-label="성별" value={gender} onChange={(e) => setGender(e.target.value as Patient['gender'])} className={SELECT}>
          <option value="">성별</option>
          <option value="남">남</option>
          <option value="여">여</option>
        </select>
        <select
          aria-label="체질"
          value={constitution}
          onChange={(e) => setConstitution(e.target.value as ConstitutionChoice | '')}
          className={SELECT}
        >
          <option value="">체질</option>
          {Object.keys(CONSTITUTION_MAP).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          <option value={NO_CONSTITUTION}>{NO_CONSTITUTION}</option>
        </select>
        <button
          type="button"
          onClick={save}
          disabled={!gender || !constitution}
          className="px-4 py-2 bg-navy text-white rounded-lg text-sm disabled:opacity-40"
        >
          저장
        </button>
        <button type="button" onClick={remove} className="ml-auto flex items-center gap-1 px-3 py-2 text-sm text-muted hover:text-pink">
          <Trash2 size={16} /> 환자 지우기
        </button>
      </div>
    </section>
  );
}
