// 종이에서 읽은 숫자를 사진과 비교해 확인하고 저장

import { useState, type FormEvent } from 'react';
import type { SheetReading } from '../../supabase/functions/inbody-photo/sheet';
import { FIELDS, findErrors, findWarnings, toForm, type FormKey, type SheetForm } from '../lib/inbodySheet';
import { toLocalDate } from '../lib/mealTime';
import { BigButton } from '../meal/BigButton';

export function SheetReview({ reading, photoUrl, onSave, onCancel }: {
  reading: SheetReading;
  photoUrl: string;
  onSave: (form: SheetForm) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(() => toForm(reading));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const today = toLocalDate(new Date());
  const allErrors = findErrors(form, today);
  const warnings = findWarnings(form, reading);
  const doubtful = new Set<FormKey>(warnings.flatMap((w) => w.fields));

  const set = (patch: Partial<SheetForm>) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    const first = Object.keys(allErrors)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    setBusy(true);
    setFailed('');
    try {
      await onSave(form);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };

  const field = (key: FormKey, label: string, value: string, onChange: (value: string) => void, type: 'text' | 'number' | 'date' = 'number') => {
    // 읽지 못한 숫자는 처음부터 표시하고, 이름과 생년월일은 저장을 누른 뒤에 표시
    const error = tried || (type === 'number' && key !== 'birthDate') ? allErrors[key] : undefined;
    const mark = error ? 'border-pink' : doubtful.has(key) ? 'border-apricot' : '';
    return (
      <div key={key}>
        <label htmlFor={key} className="block text-sm font-medium text-ink">
          {label}
        </label>
        <input
          id={key}
          type={type === 'date' ? 'date' : 'text'}
          inputMode={type === 'number' ? 'decimal' : undefined}
          max={type === 'date' ? today : undefined}
          value={value}
          onChange={(e) => onChange(type === 'number' ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value)}
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={error ? `${key}-error` : undefined}
          className={`mt-1 block w-full h-12 px-3 rounded-lg text-ink ${mark ? 'border-2' : 'border'}`}
          style={mark ? { borderColor: `var(--color-${error ? 'pink' : 'apricot'})` } : undefined}
        />
        {error && (
          <p id={`${key}-error`} className="mt-1 text-sm text-pink">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-6">
      <h1 className="text-2xl leading-snug text-ink">종이와 숫자가 같은지 확인해 주세요</h1>
      <a href={photoUrl} target="_blank" rel="noreferrer" className="block">
        <img src={photoUrl} alt="찍은 인바디 종이" className="w-full max-h-96 object-contain border border-border rounded-lg" />
        <span className="mt-1 block text-sm text-ink underline">사진 크게 보기</span>
      </a>

      <section className="space-y-3">
        <h2 className="text-lg text-ink">환자</h2>
        <div className="grid grid-cols-2 gap-3">
          {field('name', '이름', form.name, (name) => set({ name: name.slice(0, 30) }), 'text')}
          {field('birthDate', '생년월일 (예: 19510315)', form.birthDate, (v) => set({ birthDate: v.replace(/\D/g, '').slice(0, 8) }))}
          <div>
            <label htmlFor="gender" className="block text-sm font-medium text-ink">
              성별
            </label>
            <select
              id="gender"
              value={form.gender}
              onChange={(e) => set({ gender: e.target.value as SheetForm['gender'] })}
              className="mt-1 block w-full h-12 px-3 border rounded-lg text-ink"
            >
              <option value="">모름</option>
              <option value="남">남</option>
              <option value="여">여</option>
            </select>
          </div>
          {field('height', '키 (cm)', form.height, (height) => set({ height }))}
        </div>
        <p className="text-sm text-muted">이름과 생년월일이 같은 환자에게 저장됩니다. 없으면 새 환자로 등록됩니다.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg text-ink">검사 결과</h2>
        {warnings.length > 0 && (
          <ul role="alert" className="space-y-1 border-2 border-apricot rounded-lg p-3 text-base font-bold text-apricot">
            {warnings.map((w) => (
              <li key={w.text}>{w.text}</li>
            ))}
          </ul>
        )}
        {field('testedAt', '검사일', form.testedAt, (testedAt) => set({ testedAt }), 'date')}
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(({ key, label, unit }) =>
            field(
              key,
              unit ? `${label} (${unit})` : label,
              form.values[key],
              (value) => setForm((prev) => ({ ...prev, values: { ...prev.values, [key]: value } })),
            ),
          )}
        </div>
        <p className="text-sm text-muted">체수분, 기초대사량, 내장지방 레벨, 인바디 점수는 종이에 없으면 비워 두세요.</p>
      </section>

      {failed && (
        <p role="alert" className="text-base font-bold text-pink">
          {failed}
        </p>
      )}
      <div className="space-y-3">
        <BigButton type="submit" disabled={busy}>
          {busy ? '올리는 중…' : '대시보드에 올리기'}
        </BigButton>
        <BigButton plain disabled={busy} onClick={onCancel}>
          다시 찍기
        </BigButton>
      </div>
    </form>
  );
}
