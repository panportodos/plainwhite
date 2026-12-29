// 인바디 스캔 페이지 - 신규 체성분 검사 기록
// 종이 사진을 넣으면 AI가 읽은 숫자로 칸을 채우고, 원장님이 확인한 뒤 저장함

import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { ArrowLeft, Activity, FileText, ImageUp, Save } from 'lucide-react';
import type { SheetReading } from '../../supabase/functions/inbody-photo/sheet';
import { getInbodyRecords, getPatientById, saveInbodyRecord } from '../lib/storage';
import { ConstitutionBadge } from '../components/ConstitutionBadge';
import { drawSampleSheet } from '../inbody/sampleSheet';
import { isDemoAccount } from '../lib/auth';
import { FIELDS, findErrors, findOtherPerson, findWarnings, toForm, type FieldKey, type SheetForm } from '../lib/inbodySheet';
import { getIntakeCode } from '../lib/mealIntake';
import { toLocalDate } from '../lib/mealTime';
import { readSheet } from '../lib/readSheet';

const EMPTY = Object.fromEntries(FIELDS.map(({ key }) => [key, ''])) as SheetForm['values'];

interface Sheet {
  photoUrl: string;
  reading: SheetReading;
}

export function InbodyScan() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const patient = useMemo(() => (id ? getPatientById(id) : null), [id]);

  const today = toLocalDate(new Date());
  const [testedAt, setTestedAt] = useState(today);
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState('');

  // 종이 사진
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState('');
  const [samePerson, setSamePerson] = useState(false); // 종이의 이름 등이 달라도 이 환자가 맞다고 확인함
  const photoUrl = sheet?.photoUrl;
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  if (!patient) {
    return <div className="p-8 text-muted">환자를 찾을 수 없습니다.</div>;
  }

  // 종이에 키가 있으면 그 키로 BMI를 확인
  const form: SheetForm = {
    name: patient.name,
    birthDate: patient.birthDate?.replaceAll('-', '') ?? '',
    gender: patient.gender,
    height: String(sheet?.reading.height ?? patient.height),
    testedAt,
    values,
  };
  const warnings = sheet ? findWarnings(form, sheet.reading) : [];
  const doubtful = new Set(warnings.flatMap((w) => w.fields));
  const otherPerson = sheet ? findOtherPerson(sheet.reading, patient) : [];

  const read = async (getFile: () => Promise<File>) => {
    setReading(true);
    setReadError('');
    setError('');
    try {
      const file = await getFile();
      const result = await readSheet(file, await getIntakeCode('inbody'));
      const filled = toForm(result);
      setValues(filled.values);
      setTestedAt(filled.testedAt); // 읽지 못했으면 비워서 직접 고르게 함
      setSamePerson(false);
      setSheet({ photoUrl: URL.createObjectURL(file), reading: result });
    } catch (e) {
      setReadError(e instanceof Error ? e.message : String(e));
    }
    setReading(false);
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && !reading) void read(() => Promise.resolve(file));
  };

  // 저장 핸들러: 입력값을 확인한 뒤 저장
  const handleSave = () => {
    const errors = findErrors(form, today);
    if (errors.testedAt) {
      setError('검사일을 오늘 또는 지난 날짜로 선택해 주세요.');
      return;
    }
    const invalid = FIELDS.filter(({ key }) => errors[key]);
    if (invalid.length > 0) {
      setError(`숫자를 확인해 주세요: ${invalid.map((f) => f.label).join(', ')}`);
      document.getElementById(invalid[0].key)?.focus();
      return;
    }
    if (otherPerson.length > 0 && !samePerson) {
      setError('종이의 환자 정보가 다릅니다. 이 환자의 종이가 맞는지 확인하고 표시해 주세요.');
      return;
    }
    const numbers = Object.fromEntries(FIELDS.map(({ key }) => [key, Number(values[key])])) as Record<FieldKey, number>;
    // 데스크에서 QR로 이미 올린 종이일 수 있음
    if (getInbodyRecords(patient.id).some((r) => r.testedAt === testedAt && FIELDS.every(({ key }) => r[key] === numbers[key]))) {
      setError('같은 검사가 이미 저장되어 있습니다.');
      return;
    }

    try {
      saveInbodyRecord({ id: `IB-${crypto.randomUUID()}`, patientId: patient.id, testedAt, ...numbers });
    } catch {
      setError('저장하지 못했습니다. 브라우저 저장 공간이 부족하거나 저장이 막혀 있을 수 있습니다.');
      return;
    }

    alert('인바디 검사 결과가 저장되었습니다.');
    navigate(`/patients/${patient.id}`);
  };

  return (
    <div className="min-h-screen bg-surface">
      {/* 상단 헤더 */}
      <div className="bg-white border-b border-border px-4 sm:px-8 py-6">
        <button
          onClick={() => navigate(`/patients/${id}`)}
          className="flex items-center gap-2 text-muted hover:text-ink mb-4"
        >
          <ArrowLeft size={18} />
          <span className="text-sm">환자 상세로 돌아가기</span>
        </button>

        <div className="flex items-center gap-3 sm:gap-4">
          <ConstitutionBadge constitution={patient.constitution} showLabel />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink">{patient.name} 님의 인바디 스캔</h1>
            <p className="text-sm text-muted mt-1">종이 사진을 넣거나 직접 입력합니다</p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-8 max-w-[900px] mx-auto">
        <div className="bg-white rounded-card border border-border p-4 sm:p-8">
          <div className="flex items-center gap-2 mb-6">
            <Activity size={20} className="text-navy" />
            <h2 className="text-lg font-bold text-ink">검사 결과 입력</h2>
          </div>

          {/* 종이 사진으로 자동 입력 */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop}
            className="mb-8 border border-dashed border-border rounded-lg p-4 sm:p-6"
          >
            {isDemoAccount() && (
              <p className="mb-4 text-sm text-ink">예시 계정입니다. 실제 환자의 종이는 올리지 마세요.</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`flex items-center gap-2 px-4 py-3 bg-navy text-white rounded-lg text-sm font-medium focus-within:ring-2 focus-within:ring-apricot ${reading ? 'opacity-60' : 'cursor-pointer hover:bg-opacity-90'}`}
              >
                <ImageUp size={18} />
                {reading ? '숫자를 읽는 중…' : sheet ? '다른 사진 넣기' : '인바디 종이 사진 넣기'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={reading}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void read(() => Promise.resolve(file));
                  }}
                />
              </label>
              {isDemoAccount() && (
                <button
                  type="button"
                  disabled={reading}
                  onClick={() => void read(() => drawSampleSheet(patient))}
                  className="flex items-center gap-2 px-4 py-3 border border-border rounded-lg text-sm font-medium text-ink hover:bg-surface disabled:opacity-60"
                >
                  <FileText size={18} /> 예시 종이로 해 보기
                </button>
              )}
            </div>
            <p className="mt-3 text-sm text-muted">
              사진을 넣으면 아래 칸이 자동으로 채워집니다. 사진은 해외 AI 회사(Anthropic)로 보내 숫자를 읽으니 환자에게 알리고
              동의를 받아 주세요. 사진은 저장하지 않습니다.
            </p>
            {readError && (
              <p role="alert" className="mt-3 text-sm font-medium text-pink">
                {readError}
              </p>
            )}
            {sheet && (
              <div className="mt-4">
                <p role="status" className="mb-2 text-sm font-bold text-ink">
                  칸을 채웠습니다. 종이와 숫자가 같은지 확인한 뒤 저장해 주세요.
                </p>
                <a href={sheet.photoUrl} target="_blank" rel="noreferrer" className="block text-sm text-ink underline">
                  <img
                    src={sheet.photoUrl}
                    alt="넣은 인바디 종이"
                    className="mb-1 w-full max-h-[480px] object-contain border border-border rounded-lg"
                  />
                  사진 크게 보기
                </a>
              </div>
            )}
            {otherPerson.length > 0 && (
              <div role="alert" className="mt-4 border-2 border-pink rounded-lg p-3 text-sm text-ink">
                <p className="font-bold text-pink">다른 환자의 종이일 수 있습니다. 종이에 적힌 정보: {otherPerson.join(', ')}</p>
                <label className="mt-2 flex items-center gap-2">
                  <input type="checkbox" checked={samePerson} onChange={(e) => setSamePerson(e.target.checked)} />
                  {patient.name} 님의 종이가 맞습니다
                </label>
              </div>
            )}
            {warnings.length > 0 && (
              <ul role="alert" className="mt-4 space-y-1 border-2 border-apricot rounded-lg p-3 text-sm font-bold text-apricot">
                {warnings.map((w) => (
                  <li key={w.text}>{w.text}</li>
                ))}
              </ul>
            )}
          </div>

          {/* 입력 폼 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div className="sm:col-span-2">
              <label htmlFor="testedAt" className="block text-sm font-medium text-ink mb-2">
                검사일 <span className="text-pink">*</span>
              </label>
              <input
                id="testedAt"
                type="date"
                max={today}
                value={testedAt}
                onChange={(e) => setTestedAt(e.target.value)}
                className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
              />
            </div>
            {FIELDS.map(({ key, label, unit, required }) => (
              <div key={key}>
                <label htmlFor={key} className="block text-sm font-medium text-ink mb-2">
                  {unit ? `${label} (${unit})` : label} {required && <span className="text-pink">*</span>}
                </label>
                <input
                  id={key}
                  type="number"
                  step="any"
                  value={values[key]}
                  onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                  className={`w-full px-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot ${doubtful.has(key) ? 'border-apricot' : 'border-border'}`}
                />
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">* 표시가 없는 칸은 종이에 없으면 비워 두세요.</p>

          {/* 참고: 이전 검사 결과 (첫 검사면 표시하지 않음) */}
          {patient.lastTestDate && (
            <div className="mt-8 pt-6 border-t border-border">
              <h3 className="text-sm font-medium text-muted mb-4">참고: 이전 검사 결과 ({patient.lastTestDate})</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 text-xs">
                <div className="bg-surface rounded-lg p-3">
                  <div className="text-muted mb-1">골격근량</div>
                  <div className="text-ink font-medium">{patient.latestBia.skeletalMuscle} kg</div>
                </div>
                <div className="bg-surface rounded-lg p-3">
                  <div className="text-muted mb-1">체지방량</div>
                  <div className="text-ink font-medium">{patient.latestBia.bodyFat} kg</div>
                </div>
                <div className="bg-surface rounded-lg p-3">
                  <div className="text-muted mb-1">체지방률</div>
                  <div className="text-ink font-medium">{patient.latestBia.bodyFatPercent}%</div>
                </div>
                <div className="bg-surface rounded-lg p-3">
                  <div className="text-muted mb-1">기초대사량</div>
                  <div className="text-ink font-medium">{patient.latestBia.bmr} kcal</div>
                </div>
              </div>
            </div>
          )}

          {/* 오류 안내 */}
          {error && (
            <p role="alert" className="mt-8 text-sm text-pink">
              {error}
            </p>
          )}

          {/* 저장 버튼 */}
          <div className="flex gap-3 sm:gap-4 mt-8">
            <button
              onClick={() => navigate(`/patients/${id}`)}
              className="flex-1 px-6 py-3 border border-border rounded-lg text-sm font-medium text-ink hover:bg-surface transition-colors"
            >
              취소
            </button>
            <button
              onClick={handleSave}
              disabled={reading}
              className="flex-1 flex items-center justify-center gap-2 px-3 sm:px-6 py-3 bg-navy text-white rounded-lg hover:bg-opacity-90 transition-colors disabled:opacity-60"
            >
              <Save size={18} />
              <span className="font-medium">검사 결과 저장</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
