// 전체 앱 레이아웃 (사이드바 + 본문)

import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="flex min-h-screen bg-canvas">
      {/* PC: 좌측 고정 사이드바 / 휴대폰·태블릿: 하단 탭 메뉴 */}
      <Sidebar />

      {/* 본문 영역 (메뉴 자리만큼 PC는 왼쪽, 휴대폰은 아래쪽을 비움) */}
      <main className="relative flex-1 min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:ml-[220px]">
        {/* 상자 앞면의 큰 돋을새김 원 (장식) */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[360px] overflow-hidden pointer-events-none">
          <div className="emboss w-[300px] h-[300px] -top-[170px] -right-[90px] sm:w-[560px] sm:h-[560px] sm:-top-[330px] sm:-right-[150px]" />
        </div>
        <div className="relative">
          {/* 로그인 기능이 생기기 전까지 보이는 체험용 안내 */}
          <p className="px-4 sm:px-8 py-2 text-xs text-center text-ink bg-surface border-b border-border">
            체험용 화면입니다. 기본으로 보이는 환자는 가상의 예시이니, 실제 환자 정보는 입력하지 마세요.
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}
