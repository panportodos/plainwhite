// 이름, 생년월일, 키, 몸무게를 큰 칸으로 입력

import { useState, type FormEvent } from 'react';
import { ageOn, isBirthDate } from '../lib/birth';
import { toLocalDate } from '../lib/mealTime';
import type { Person } from '../lib/qrPatient';
import { BigButton } from './BigButton';

const MIN_AGE = 14; // 이보다 어리면 보호자 동의가 필요해 이 화면으로 받지 않음

type Field = keyof Person;
type Errors = Partial<Record<Field, string>>;

export function PersonForm({ onDone }: { onDone: (person: Person) => Promise<void> }) {
  const [form, setForm] = useState<Record<Field, string>>({ name: '', birthDate: '', height: '', weight: '' });
  const [errors, setErrors] = useState<Errors>({});

  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const today = toLocalDate(new Date());
  const digits = form.birthDate;
  const birthDate = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
  const birthOk = digits.length === 8 && isBirthDate(birthDate, today);

  const change = (field: Field, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const height = Number(form.height);
    const weight = Number(form.weight);
    const found: Errors = {};
    if (!form.name.trim()) found.name = '이름을 적어 주세요.';
    if (!birthOk) found.birthDate = '숫자 8자리로 적어 주세요.';
    else if (ageOn(birthDate, today) < MIN_AGE) found.birthDate = `만 ${MIN_AGE}세 미만은 데스크에 말씀해 주세요.`;
    if (!(height >= 100 && height <= 250)) found.height = '키를 다시 확인해 주세요.';
    if (!(weight >= 20 && weight <= 300)) found.weight = '몸무게를 다시 확인해 주세요.';
    setErrors(found);
    const first = (Object.keys(form) as Field[]).find((field) => found[field]);
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setBusy(true);
    setFailed('');
    try {
      await onDone({ name: form.name.trim(), birthDate, height, weight });
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const field = (id: Field, label: string, options: { hint?: string; numeric?: 'numeric' | 'decimal'; max: number }) => (
    <div>
      <label htmlFor={id} className="block text-2xl font-bold text-ink">
        {label}
      </label>
      <input
        id={id}
        value={form[id]}
        onChange={(e) => change(id, options.numeric ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value)}
        inputMode={options.numeric}
        maxLength={options.max}
        autoComplete="off"
        aria-invalid={!!errors[id]}
        aria-describedby={`${id}-note`}
        className="big-field mt-2 block w-full h-20 px-4 border-2 rounded-lg font-bold text-ink"
      />
      <p id={`${id}-note`} className={`mt-2 text-xl ${errors[id] ? 'font-bold text-pink' : 'text-ink'}`}>
        {errors[id] || options.hint}
      </p>
    </div>
  );

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-6">
      {field('name', '이름', { max: 30 })}
      {field('birthDate', '생년월일', {
        numeric: 'numeric',
        max: 8,
        hint: birthOk
          ? `${Number(digits.slice(0, 4))}년 ${Number(digits.slice(4, 6))}월 ${Number(digits.slice(6))}일`
          : '예: 19510315',
      })}
      {field('height', '키 (cm)', { numeric: 'decimal', max: 5 })}
      {field('weight', '몸무게 (kg)', { numeric: 'decimal', max: 5 })}
      {failed && (
        <p role="alert" className="text-xl font-bold text-pink">
          {failed}
        </p>
      )}
      <BigButton type="submit" disabled={busy}>
        {busy ? '잠시만 기다려 주세요' : '다음'}
      </BigButton>
    </form>
  );
}
