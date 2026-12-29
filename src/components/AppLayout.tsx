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
      <main className="flex-1 min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:ml-[220px]">
        {children}
      </main>
    </div>
  );
}
