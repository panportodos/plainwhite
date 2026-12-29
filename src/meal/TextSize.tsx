// 상단의 "큰글씨" 버튼. 켜면 화면 전체가 커지고, 다음 화면과 다음 방문에도 유지됨

import { useLayoutEffect, useState } from 'react';
import { Check } from 'lucide-react';

const NORMAL = '112.5%'; // 브라우저 기본 글자 크기 기준
const BIG = '150%';
const KEY = 'meal_big_text';

function load(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function TextSize() {
  const [big, setBig] = useState(load);
  useLayoutEffect(() => {
    document.documentElement.style.fontSize = big ? BIG : NORMAL;
  }, [big]);

  const toggle = () => {
    setBig(!big);
    try {
      localStorage.setItem(KEY, big ? '0' : '1');
    } catch {
      // 기억하지 못해도 지금 화면에는 적용됨
    }
  };
  // 켜고 꺼도 버튼이 같은 자리에 있도록 버튼 크기는 px로 고정
  return (
    <button
      type="button"
      aria-pressed={big}
      onClick={toggle}
      className={`flex h-[52px] shrink-0 items-center gap-[4px] rounded-lg border-2 border-ink px-[12px] text-[20px] font-bold ${
        big ? 'bg-navy text-white' : 'bg-white text-ink'
      }`}
    >
      {big && <Check className="h-[20px] w-[20px] shrink-0" />}
      큰글씨
    </button>
  );
}
