// 신규 환자 등록 페이지

import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { getAllPatients, savePatient } from '../lib/storage';
import { isDemoAccount } from '../lib/auth';
import { CONSTITUTION_MAP, NO_CONSTITUTION } from '../lib/constants';
import {
  createPatient,
  suggestChartNumber,
  validateNewPatient,
  type NewPatientErrors,
  type NewPatientForm,
} from '../lib/newPatient';
import type { Constitution } from '../lib/types';

const CONSTITUTIONS = Object.keys(CONSTITUTION_MAP) as Constitution[];

const INPUT_CLASS =
  'w-full px-4 py-2 border border-border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-apricot';

interface FieldProps {
  id: keyof NewPatientForm;
  label: string;
  error?: string;
  children: ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink mb-2">
        {label} <span className="text-pink">*</span>
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-pink">
          {error}
        </p>
      )}
    </div>
  );
}

export function NewPatient() {
  const navigate = useNavigate();
  const [form, setForm] = useState<NewPatientForm>(() => ({
    name: '',
    chartNumber: suggestChartNumber(getAllPatients()),
    gender: '',
    birthDate: '',
    constitution: '',
    height: '',
    weight: '',
  }));
  const [errors, setErrors] = useState<NewPatientErrors>({});
  const [saveError, setSaveError] = useState('');

  // 입력칸마다 공통으로 쓰는 속성
  const bind = (field: keyof NewPatientForm) => ({
    id: field,
    value: form[field],
    onChange: (e: { target: { value: string } }) => {
      const { value } = e.target;
      setForm((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    },
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    className: INPUT_CLASS,
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const patients = getAllPatients();
    const found = validateNewPatient(form, patients);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      savePatient(createPatient(form));
    } catch {
      setSaveError('저장하지 못했습니다. 브라우저 저장 공간이 가득 찼거나 저장이 막혀 있을 수 있습니다.');
      return;
    }
    navigate('/patients');
  };

  return (
    <div className="min-h-screen bg-surface">
      <div className="bg-white border-b border-border px-4 sm:px-8 py-6">
        <button
          type="button"
          onClick={() => navigate('/patients')}
          className="flex items-center gap-2 text-muted hover:text-ink mb-4"
        >
          <ArrowLeft size={18} />
          <span className="text-sm">환자 목록으로 돌아가기</span>
        </button>
        <h1 className="text-xl sm:text-2xl font-bold text-ink">신규 환자 등록</h1>
        <p className="text-sm text-muted mt-1">
          {isDemoAccount()
            ? '예시 계정에서 등록한 환자는 이 브라우저에만 저장됩니다'
            : '등록한 환자는 한의원 계정에 저장되어 다른 기기에서도 볼 수 있습니다'}
        </p>
      </div>

      <div className="p-4 sm:p-8 max-w-[900px] mx-auto">
        <form onSubmit={handleSubmit} noValidate className="bg-white rounded-lg border border-border p-4 sm:p-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <Field id="name" label="이름" error={errors.name}>
              <input type="text" autoComplete="off" placeholder="예: 홍길동" {...bind('name')} />
            </Field>
            <Field id="chartNumber" label="차트번호" error={errors.chartNumber}>
              <input type="text" autoComplete="off" {...bind('chartNumber')} />
            </Field>
            <Field id="gender" label="성별" error={errors.gender}>
              <select {...bind('gender')}>
                <option value="">선택</option>
                <option value="남">남</option>
                <option value="여">여</option>
              </select>
            </Field>
            <Field id="birthDate" label="생년월일" error={errors.birthDate}>
              <input type="date" min="1900-01-01" {...bind('birthDate')} />
            </Field>
            <Field id="height" label="키 (cm)" error={errors.height}>
              <input type="number" inputMode="decimal" step="0.1" placeholder="예: 165" {...bind('height')} />
            </Field>
            <Field id="weight" label="체중 (kg)" error={errors.weight}>
              <input type="number" inputMode="decimal" step="0.1" placeholder="예: 60.5" {...bind('weight')} />
            </Field>
            <Field id="constitution" label="체질" error={errors.constitution}>
              <select {...bind('constitution')}>
                <option value="">선택</option>
                {CONSTITUTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c} ({CONSTITUTION_MAP[c].productName})
                  </option>
                ))}
                <option value={NO_CONSTITUTION}>{NO_CONSTITUTION}</option>
              </select>
            </Field>
          </div>

          {saveError && (
            <p role="alert" className="mt-6 text-sm text-pink">
              {saveError}
            </p>
          )}

          <div className="flex gap-3 sm:gap-4 mt-8">
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className="flex-1 px-6 py-3 border border-border rounded-lg text-sm font-medium text-ink hover:bg-surface transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-2 px-3 sm:px-6 py-3 bg-navy text-white rounded-lg hover:bg-opacity-90 transition-colors"
            >
              <UserPlus size={18} />
              <span className="font-medium">환자 등록</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
