// 로그인 화면의 틀: 소개 문구·체질 그림·기능 소개 + 로그인 카드

import { Activity, Pill, Target, Utensils } from 'lucide-react';
import emblem from '../assets/emblem.svg';
import { ConstitutionWheel } from './ConstitutionWheel';

const FEATURES = [
  { icon: Activity, label: '인바디 기록' },
  { icon: Utensils, label: '체질별 식단' },
  { icon: Pill, label: '복용 관리' },
  { icon: Target, label: '단백질 섭취량 추천' },
];

export function LoginFrame({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-white overflow-hidden flex flex-col">
      <header className="relative w-full max-w-[1240px] mx-auto px-5 sm:px-8 pt-6 lg:pt-8 flex items-center gap-3">
        <img src={emblem} alt="" className="w-9 h-9" />
        <div className="flex flex-col">
          <span className="text-[10px] font-medium tracking-[0.18em] text-ink">PLAINWHITE</span>
          <span className="text-lg leading-6 font-bold tracking-tight text-ink">담백보감</span>
        </div>
      </header>

      {/* 휴대폰: 문구 → 로그인 → 그림 → 기능 / PC: 왼쪽 소개, 오른쪽 로그인 */}
      <div className="relative flex-1 w-full max-w-[1240px] mx-auto px-5 sm:px-8 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr_380px] lg:grid-rows-[auto_auto] lg:content-center gap-x-8 xl:gap-x-12 gap-y-8 lg:gap-y-12">
        <section className="self-center max-lg:text-center">
          <p className="text-3xl sm:text-4xl xl:text-[44px] leading-tight xl:leading-tight font-bold tracking-tight text-ink">
            한의원에서 <br className="hidden lg:inline" />
            관리하는
            <br />
            단백질 솔루션
          </p>
          <span aria-hidden="true" className="block w-7 h-0.5 bg-navy my-4 lg:my-6 max-lg:mx-auto" />
          <p className="text-sm sm:text-base leading-relaxed text-muted">
            인바디 기록부터 식단 관리까지
            <br />
            담백보감이 함께합니다.
          </p>
        </section>

        <main className="w-full max-w-[420px] mx-auto self-center bg-white border border-border rounded-card p-6 sm:p-8 lg:col-start-3 lg:row-start-1 lg:row-span-2">
          <h1 className="text-2xl text-ink">{title}</h1>
          <p className="text-sm text-muted text-balance mt-1 mb-6">{hint}</p>
          {children}
        </main>

        <ConstitutionWheel className="w-full max-w-[300px] lg:max-w-[400px] mx-auto self-center lg:col-start-2 lg:row-start-1" />

        <ul aria-label="주요 기능" className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:gap-4 lg:col-start-1 lg:col-span-2 lg:row-start-2">
          {FEATURES.map(({ icon: Icon, label }) => (
            <li key={label} className="flex flex-col items-center justify-center gap-3 bg-white border border-border rounded-card px-2 py-6">
              <Icon size={28} strokeWidth={1.5} className="text-ink" aria-hidden="true" />
              <span className="text-sm font-medium text-ink text-center text-balance">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
