// 사상체질 원형 그림 (로그인 화면): 패키지의 돋을새김 원을 네 체질로 나눔

import { CONSTITUTION_MAP } from '../lib/constants';
import type { Constitution } from '../lib/types';

const QUARTERS: { name: Constitution; x: number; y: number }[] = [
  { name: '태양인', x: 100, y: 128 },
  { name: '태음인', x: 300, y: 128 },
  { name: '소양인', x: 100, y: 262 },
  { name: '소음인', x: 300, y: 262 },
];

// 사람 모양의 오른쪽 절반. 왼쪽은 뒤집어서 그림
const HALF_BODY =
  'M-0.5 27H5C5 36 6 38 12 41C20 43 26 45 27 54C29 68 31 80 32 92C34 104 37 116 38 126C40 132 40 138 37 143C35 145 33 143 33 139C32 134 32 130 31.5 126C29 114 26 104 24 94C22 84 21 76 19.5 68C19 80 16.5 88 16.5 96C17 106 20 112 20.5 122C21 140 18 156 16.5 170C17.5 182 16 196 12.5 214C12 220 15 226 14 230C11 232 7 232 5.5 229C5 222 6 216 5.5 212C4 196 4.5 184 4.5 172C4 156 2.5 144 -0.5 132Z';

export function ConstitutionWheel({ className = '' }: { className?: string }) {
  return (
    <div className={`relative aspect-square ${className}`}>
      <div aria-hidden="true" className="emboss inset-0" />
      <svg viewBox="0 0 400 400" role="img" aria-label="태양인, 태음인, 소양인, 소음인 네 가지 체질" className="relative w-full h-full">
        <g stroke="var(--color-border)" strokeWidth="1.5">
          <line x1="200" y1="14" x2="200" y2="386" />
          <line x1="14" y1="200" x2="386" y2="200" />
        </g>
        {/* 가운데 선이 사람에게 닿지 않도록 흰 여백 */}
        <ellipse cx="200" cy="200" rx="56" ry="138" fill="#FFFFFF" />
        <g transform="translate(200 84)" fill="var(--color-ink)">
          <ellipse cx="0" cy="15" rx="10.5" ry="14" />
          <path d={HALF_BODY} />
          <path d={HALF_BODY} transform="scale(-1 1)" />
        </g>
        {QUARTERS.map(({ name, x, y }) => (
          <g key={name} textAnchor="middle">
            <text x={x} y={y} fontSize="30" fontWeight="500" fill={CONSTITUTION_MAP[name].color}>
              {CONSTITUTION_MAP[name].hanja}
            </text>
            <text x={x} y={y + 28} fontSize="17" fontWeight="700" fill="var(--color-ink)">
              {name}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
