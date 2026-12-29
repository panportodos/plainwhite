// 상단바 컴포넌트

import { Bell, LogOut } from 'lucide-react';
import { isDemoAccount, logout, useAccount } from '../lib/auth';

interface TopbarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode; // 우측 버튼 등 추가 요소
}

export function Topbar({ title, subtitle, actions }: TopbarProps) {
  const account = useAccount();
  const doctor = `${account?.doctorName ?? ''} 원장`;

  return (
    <div className="bg-white border-b border-border px-4 sm:px-8 py-4">
      {/* 상단 라인: 한의원명·원장 / 알림·유저 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>{account?.clinicName}</span>
          <span>·</span>
          <span>{doctor}</span>
        </div>

        <div className="flex items-center gap-4">
          {/* 알림 벨 */}
          <button className="relative p-2 hover:bg-surface rounded-lg transition-colors">
            <Bell size={18} className="text-muted" />
            {/* 읽지 않은 알림 뱃지 */}
            <span className="absolute top-1 right-1 w-2 h-2 bg-pink rounded-full" />
          </button>

          {/* 로그인 사용자 */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-navy text-white flex items-center justify-center text-xs font-medium">
              {doctor[0]}
            </div>
            <span className="hidden sm:inline text-sm text-ink">{doctor}</span>
          </div>

          <button
            onClick={() => void logout()}
            className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-lg text-sm text-ink hover:bg-surface whitespace-nowrap"
          >
            <LogOut size={16} />
            로그아웃
          </button>
        </div>
      </div>

      {isDemoAccount() && (
        <p className="mb-3 px-3 py-2 bg-apricot/15 text-apricot-ink text-xs rounded-lg">
          예시 한의원 계정입니다. 누구나 쓸 수 있는 계정이니 실제 환자 정보는 입력하지 마세요.
        </p>
      )}

      {/* 페이지 제목 라인 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-medium text-ink">{title}</h1>
          {subtitle && (
            <p className="text-sm text-muted mt-1">{subtitle}</p>
          )}
        </div>
        {actions && <div>{actions}</div>}
      </div>
    </div>
  );
}
