// QR로 여는 식단 사진 체험 화면. 로그인과 API 키 없이 쓰고, 아무것도 저장하지 않음

import emblem from '../assets/emblem.svg';
import { MealPhotoUploader } from '../components/MealPhotoUploader';
import { analyzeTrialPhoto } from './trialAnalysis';

export function MealTrial() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[640px] mx-auto px-4 sm:px-6 py-6">
        <header className="flex items-center gap-3">
          <img src={emblem} alt="" className="w-9 h-9" />
          <div className="flex flex-col">
            <span className="text-[10px] font-medium tracking-[0.18em] text-ink">PLAINWHITE</span>
            <span className="text-lg leading-6 font-bold tracking-tight text-ink">담백보감</span>
          </div>
        </header>
        <main className="mt-8">
          <h1 className="text-2xl sm:text-3xl leading-snug text-ink">
            식사 사진 한 장으로
            <br />
            단백질을 확인해 보세요
          </h1>
          <span aria-hidden="true" className="block w-7 h-0.5 bg-navy my-5" />
          <MealPhotoUploader analyzePhoto={analyzeTrialPhoto} startOnClick />
        </main>
        <footer className="mt-6 text-xs leading-relaxed text-muted">
          체험용 화면이라 사진과 결과를 저장하지 않습니다. 창을 닫으면 사라집니다.
          <br />
          AI가 사진을 보고 추정한 값이므로 실제와 다를 수 있으며, 진단이나 치료를 대신하지 않습니다.
        </footer>
      </div>
    </div>
  );
}
