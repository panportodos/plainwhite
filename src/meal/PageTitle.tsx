import type { ReactNode } from 'react';

// 환자 화면의 제목. 패키지처럼 제목 아래에 짧은 선을 둠
export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <div>
      <h1 className="text-3xl leading-snug text-ink">{children}</h1>
      <span aria-hidden="true" className="mt-4 block h-0.5 w-7 bg-navy" />
    </div>
  );
}
