// 메뉴 컴포넌트 (PC는 좌측 사이드바, 휴대폰·태블릿은 하단 탭)

import { Link, useLocation } from 'react-router-dom';
import { useAccount } from '../lib/auth';
import {
  LayoutDashboard,
  Users,
  BarChart3,
  Trophy,
  Settings,
  UtensilsCrossed
} from 'lucide-react';
import emblem from '../assets/emblem.svg';

const menuItems = [
  { path: '/', label: '대시보드', icon: LayoutDashboard },
  { path: '/patients', label: '환자 관리', icon: Users },
  { path: '/intake', label: '식단 접수', icon: UtensilsCrossed },
  { path: '/analytics', label: '데이터 분석', icon: BarChart3 },
  { path: '/engagement', label: '환자 참여', icon: Trophy },
  { path: '/settings', label: '설정', icon: Settings },
];

export function Sidebar() {
  const location = useLocation();
  const account = useAccount();

  return (
    <>
    <aside className="hidden lg:flex w-[220px] bg-white border-r border-border h-screen flex-col fixed left-0 top-0 overflow-hidden">
      {/* 패키지 아래쪽의 돋을새김 원 */}
      <div aria-hidden="true" className="emboss w-[400px] h-[400px] left-4 -bottom-[190px]" />

      {/* 로고 영역 */}
      <div className="relative p-6">
        <div className="flex items-center gap-3">
          {/* PlainWhite 원형 문양 */}
          <img src={emblem} alt="" className="w-9 h-9" />
          <div className="flex flex-col">
            <span className="text-[10px] font-medium tracking-[0.18em] text-ink">PLAINWHITE</span>
            <span className="text-lg leading-6 font-bold tracking-tight text-ink">담백보감</span>
          </div>
        </div>
      </div>

      {/* 메뉴 */}
      <nav className="relative flex-1 p-4">
        <ul className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={`
                    flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors
                    ${isActive
                      ? 'text-ink font-bold'
                      : 'text-muted hover:text-ink hover:bg-surface'
                    }
                  `}
                >
                  <Icon size={18} />
                  <span className="text-sm">{item.label}</span>
                  {/* 현재 화면 표시: 패키지의 짧은 선 */}
                  {isActive && <span aria-hidden="true" className="ml-auto w-4 h-0.5 bg-navy" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* 하단 한의원 정보 */}
      <div className="relative p-6">
        <div className="text-xs text-muted">
          <p className="font-medium text-ink mb-1">{account?.clinicName}</p>
          <p>{account?.doctorName} 원장</p>
        </div>
      </div>
    </aside>

    {/* 휴대폰·태블릿 하단 탭 */}
    <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-border pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-6">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path);
          return (
            <li key={item.path}>
              <Link
                to={item.path}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 h-16 text-[10px] min-[380px]:text-[11px] whitespace-nowrap ${
                  isActive ? 'text-navy font-bold' : 'text-muted'
                }`}
              >
                <Icon size={20} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </>
  );
}
