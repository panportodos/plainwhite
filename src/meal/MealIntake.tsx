// 데스크의 QR로 연 화면: 차트번호 → 이름 확인 → 동의 → 식단 등록
// 어르신이 혼자 쓰실 수 있도록 한 화면에 한 가지만 묻고, 글자와 버튼을 크게 함

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { MealPhotos } from './MealPhotos';
import { BigButton } from './BigButton';
import { createIntake, type FoundPatient } from './intake';

type Step = 'chart' | 'name' | 'agree' | 'photos' | 'done';

export function MealIntake({ code }: { code: string }) {
  const intake = useMemo(() => createIntake(code), [code]);
  const [clinic, setClinic] = useState('');
  const [step, setStep] = useState<Step>('chart');
  const [chart, setChart] = useState('');
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    intake
      .clinicName()
      .then((name) => (name ? setClinic(name) : setError('지금은 쓰지 않는 QR입니다. 데스크에 말씀해 주세요.')))
      .catch((e: Error) => setError(e.message));
  }, [intake]);

  const go = (next: Step) => {
    setError('');
    setStep(next);
    window.scrollTo(0, 0);
  };
  const restart = () => {
    setChart('');
    setPatient(null);
    go('chart');
  };

  const find = async () => {
    setBusy(true);
    setError('');
    try {
      const found = await intake.findPatient(chart);
      setPatient(found);
      if (found) go('name');
      else setError('없는 번호입니다. 번호를 다시 확인해 주세요.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const alert = error && (
    <p role="alert" className="text-xl font-bold text-pink">
      {error}
    </p>
  );
  if (!clinic) return alert || <p className="text-xl text-ink">잠시만 기다려 주세요.</p>;

  if (step === 'chart') {
    return (
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (chart && !busy) void find();
        }}
      >
        <Title>
          <label htmlFor="chart">차트번호를 적어 주세요</label>
        </Title>
        <input
          id="chart"
          value={chart}
          onChange={(e) => {
            setChart(e.target.value.replace(/[^0-9]/g, ''));
            setError('');
          }}
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          className="big-field block w-full h-20 px-4 border-2 rounded-lg text-center font-bold text-ink"
        />
        {alert}
        <BigButton type="submit" disabled={!chart || busy}>
          {busy ? '찾는 중…' : '확인'}
        </BigButton>
      </form>
    );
  }

  if (step === 'name') {
    return (
      <div className="space-y-6">
        <Title>
          <span className="block text-4xl">{patient?.name} 님</span>
          <span className="mt-2 block">본인이 맞으세요?</span>
        </Title>
        <BigButton onClick={() => go('agree')}>네, 맞습니다</BigButton>
        <BigButton plain onClick={restart}>
          아니요
        </BigButton>
      </div>
    );
  }

  if (step === 'agree') {
    return (
      <div className="space-y-6">
        <Title>동의해 주세요</Title>
        <ul className="space-y-4 text-xl leading-relaxed text-ink">
          <li>식사 사진과 분석 결과를 {clinic} 진료 기록에 저장하고 상담에 씁니다.</li>
          <li>사진은 해외 AI 회사(Anthropic)로 보내 분석합니다.</li>
          <li>동의하지 않아도 진료를 받으실 수 있습니다.</li>
        </ul>
        <BigButton onClick={() => go('photos')}>동의합니다</BigButton>
        <BigButton plain onClick={restart}>
          동의하지 않습니다
        </BigButton>
      </div>
    );
  }

  if (step === 'photos') {
    return <MealPhotos register={(meals) => intake.register(patient!.ticket, meals)} onDone={() => go('done')} />;
  }

  return (
    <div className="space-y-6">
      <Title>등록했습니다</Title>
      <p className="text-xl leading-relaxed text-ink">원장님이 진료실에서 보십니다.</p>
      <BigButton onClick={restart}>마치기</BigButton>
      <BigButton plain onClick={() => go('photos')}>
        사진 더 넣기
      </BigButton>
    </div>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h1 className="text-3xl leading-snug font-bold text-ink">{children}</h1>;
}
