// 한의원의 QR로 연 화면: 동의 → 이름·생년월일·키·몸무게 → 사진 → 결과
// 어르신이 혼자 쓰실 수 있도록 글자와 버튼을 크게 하고 꼭 필요한 문구만 둠

import { useEffect, useMemo, useState } from 'react';
import { ageOn } from '../lib/birth';
import { toLocalDate } from '../lib/mealTime';
import type { Person } from '../lib/qrPatient';
import { BigButton } from './BigButton';
import { MealPhotos } from './MealPhotos';
import { MealResult } from './MealResult';
import { PageTitle } from './PageTitle';
import { PersonForm } from './PersonForm';
import { createIntake, type IntakeMeal } from './intake';

type Step = 'agree' | 'refused' | 'person' | 'photos' | 'result';

export function MealIntake({ code }: { code: string }) {
  const intake = useMemo(() => createIntake(code), [code]);
  const [clinic, setClinic] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState<Step>('agree');
  const [person, setPerson] = useState<Person | null>(null);
  const [meals, setMeals] = useState<IntakeMeal[]>([]);

  useEffect(() => {
    intake
      .clinicName()
      .then((name) => (name ? setClinic(name) : setError('지금은 쓰지 않는 QR입니다. 데스크에 말씀해 주세요.')))
      .catch((e: Error) => setError(e.message));
  }, [intake]);

  const go = (next: Step) => {
    setStep(next);
    window.scrollTo(0, 0);
  };
  const restart = () => {
    setPerson(null);
    setMeals([]);
    go('agree');
  };

  if (error) {
    return (
      <p role="alert" className="text-xl font-semibold text-pink">
        {error}
      </p>
    );
  }
  if (!clinic) return <p className="text-xl text-ink">잠시만 기다려 주세요.</p>;

  if (step === 'person') {
    return (
      <PersonForm
        onDone={async (next) => {
          await intake.register(next, []); // 사진을 넣기 전에 환자로 먼저 등록
          setPerson(next);
          go('photos');
        }}
      />
    );
  }
  if (step === 'photos' && person) {
    return (
      <MealPhotos
        register={(added) => intake.register(person, added)}
        onDone={(added) => {
          setMeals((prev) => [...prev, ...added]);
          go('result');
        }}
      />
    );
  }
  if (step === 'result' && person) {
    return (
      <MealResult
        person={person}
        age={ageOn(person.birthDate, toLocalDate(new Date()))}
        meals={meals}
        onMore={() => go('photos')}
        onFinish={restart}
      />
    );
  }
  if (step === 'refused') {
    return (
      <div className="space-y-8">
        <PageTitle>식사 내용은 원장님께 직접 말씀해 주세요</PageTitle>
        <BigButton plain onClick={restart}>
          처음으로
        </BigButton>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageTitle>
        식사 사진으로
        <br />
        단백질이 충분한지
        <br />
        알려 드립니다
      </PageTitle>
      <ul className="divide-y divide-border border-y border-border text-lg leading-relaxed text-ink">
        <li className="py-4">
          이름, 생년월일, 키, 몸무게, 식사 사진과 분석 결과를 <strong>{clinic} 진료 기록에 저장</strong>하고 상담에 씁니다.
        </li>
        <li className="py-4">
          사진은 <strong>해외 AI 회사(Anthropic)로 보내</strong> 분석합니다.
        </li>
        <li className="py-4">동의하지 않아도 진료를 받으실 수 있습니다.</li>
      </ul>
      <div className="space-y-3">
        <BigButton onClick={() => go('person')}>동의하고 시작</BigButton>
        <BigButton plain onClick={() => go('refused')}>
          동의하지 않습니다
        </BigButton>
      </div>
    </div>
  );
}
