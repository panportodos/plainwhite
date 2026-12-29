// QR로 여는 식단 사진 화면. 로그인과 API 키 없이 씀
// 주소에 한의원 번호(?c=)가 있으면 환자가 차트에 식단을 등록하는 화면, 없으면 체험 화면

import { useRef, useState } from 'react';
import emblem from '../assets/emblem.svg';
import { MealPhotoUploader } from '../components/MealPhotoUploader';
import type { MealRecord } from '../lib/types';
import { MealIntake } from './MealIntake';
import { SavedMealList } from './SavedMealList';
import { TextSize } from './TextSize';
import { intakeCode, isTrialQr } from './intake';
import { loadMeals, storeMeals } from './savedMeals';
import { analyzeTrialPhoto } from './trialAnalysis';

export function MealTrial() {
  return (
    <div className="relative min-h-screen bg-white">
      {intakeCode && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-80 overflow-hidden">
          <span className="emboss -top-52 -right-28 h-80 w-80" />
        </div>
      )}
      <div className="relative max-w-[640px] mx-auto px-5 sm:px-6 py-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={emblem} alt="" className="w-9 h-9" />
            <div className="flex flex-col">
              <span className="text-[10px] font-medium tracking-[0.18em] text-ink">PLAINWHITE</span>
              <span className="text-[18px] leading-6 font-bold tracking-tight text-ink">담백보감</span>
            </div>
          </div>
          {intakeCode && <TextSize />}
        </header>
        <main className="mt-8">
          {intakeCode ? (
            <>
              {isTrialQr && (
                <p className="mb-6 rounded-xl border border-border px-4 py-3 text-base text-ink">
                  체험용 화면입니다. 실제 이름 대신 가상의 이름을 적어 주세요.
                </p>
              )}
              <MealIntake code={intakeCode} />
            </>
          ) : (
            <>
              <h1 className="text-2xl sm:text-3xl leading-snug text-ink">
                식사 사진 한 장으로
                <br />
                영양소를 확인해 보세요
              </h1>
              <span aria-hidden="true" className="block w-7 h-0.5 bg-navy my-5" />
              <TrialMeals />
            </>
          )}
        </main>
        {!intakeCode && (
          <footer className="mt-6 text-xs leading-relaxed text-muted">
            저장한 식단은 지금 쓰는 기기의 브라우저에만 남고, 서버에는 보관하지 않습니다.
            <br />
            AI가 사진을 보고 추정한 값이므로 실제와 다를 수 있으며, 진단이나 치료를 대신하지 않습니다.
          </footer>
        )}
      </div>
    </div>
  );
}

// 누구나 써 보는 화면: 저장한 식단은 방문자의 브라우저에만 남음
function TrialMeals() {
  const [meals, setMeals] = useState<MealRecord[]>(loadMeals);
  const [storeFailed, setStoreFailed] = useState(false);
  const savedRef = useRef<HTMLElement>(null);

  const update = (next: MealRecord[]) => {
    setMeals(next);
    setStoreFailed(!storeMeals(next));
  };
  const save = (records: MealRecord[]) => {
    update([...meals, ...records]);
    // 저장한 식단이 바로 보이도록 아래 목록으로 이동
    requestAnimationFrame(() => savedRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };
  const remove = (id: string) => {
    if (window.confirm('이 식단을 지울까요?')) update(meals.filter((meal) => meal.id !== id));
  };

  return (
    <>
      <MealPhotoUploader analyzePhoto={analyzeTrialPhoto} startOnClick onSave={save} saveLabel="식단 저장하기" />

      {meals.length > 0 && (
        <section ref={savedRef} className="pt-8">
          <h2 className="text-lg text-ink">저장한 식단</h2>
          {storeFailed && (
            <p className="mt-2 text-xs text-pink">
              이 휴대폰에 저장할 공간이 부족합니다. 창을 닫으면 방금 저장한 식단이 사라질 수 있습니다.
            </p>
          )}
          <SavedMealList meals={meals} onDelete={remove} />
        </section>
      )}
    </>
  );
}
