// 한의원 QR(?c=번호)로 연 화면: 환자가 식단을 원장님께 보냄
// 여러 환자가 같은 기기를 쓸 수 있으므로 이 기기에는 아무것도 저장하지 않음

import { useEffect, useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { MealPhotoUploader } from '../components/MealPhotoUploader';
import { VISIT_FIELD } from '../lib/visitField';
import type { MealRecord } from '../lib/types';
import { IntakeStart } from './IntakeStart';
import { fetchClinicName, sendMeals } from './intake';
import { analyzeTrialPhoto } from './trialAnalysis';

type Clinic = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; name: string };

export function MealIntake({ code }: { code: string }) {
  const [clinic, setClinic] = useState<Clinic>({ status: 'loading' });
  const [visit, setVisit] = useState('');
  const [sentCount, setSentCount] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchClinicName(code)
      .then((name) =>
        setClinic(
          name
            ? { status: 'ready', name }
            : { status: 'failed', message: '더 이상 쓰지 않는 QR입니다. 접수처에 문의해 주세요.' },
        ),
      )
      .catch((e: Error) => setClinic({ status: 'failed', message: e.message }));
  }, [code]);

  const send = async (records: MealRecord[]) => {
    setError('');
    try {
      await sendMeals(code, visit, records);
      setSentCount((n) => n + records.length);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  if (clinic.status === 'loading') return <p className="text-sm text-muted">한의원을 확인하고 있습니다.</p>;
  if (clinic.status === 'failed') {
    return (
      <p className="flex items-center gap-2 text-sm text-pink">
        <AlertCircle size={16} className="shrink-0" /> {clinic.message}
      </p>
    );
  }

  return (
    <>
      <p className="mb-4 text-sm text-ink">
        <strong>{clinic.name}</strong> 원장님께 오늘 드신 식단을 보냅니다.
      </p>
      {!visit ? (
        <IntakeStart clinicName={clinic.name} onStart={setVisit} />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">
            {VISIT_FIELD.label} <strong className="text-ink">{visit}</strong>
          </p>
          {sentCount > 0 && (
            <div role="status" className="mb-4 border border-border rounded-lg p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-ink">
                <Check size={18} className="text-diet-good" /> 식단 {sentCount}건을 보냈습니다
              </p>
              <p className="mt-1 text-xs text-muted">진료실에서 원장님이 보고 상담해 드립니다. 더 보내실 수도 있습니다.</p>
              <button
                onClick={() => {
                  setVisit('');
                  setSentCount(0);
                }}
                className="mt-3 px-4 py-2 border border-border rounded-lg text-sm text-ink"
              >
                마치기
              </button>
            </div>
          )}
          <MealPhotoUploader
            analyzePhoto={analyzeTrialPhoto}
            startOnClick
            onSave={send}
            saveLabel="원장님께 식단 보내기"
            savingLabel="보내는 중…"
            photoSide={720}
          />
          {error && (
            <p role="alert" className="mt-3 text-sm text-pink">
              {error}
            </p>
          )}
        </>
      )}
    </>
  );
}
