// 상단의 "큰글씨" 버튼. 켜면 글자만 커지고(여백과 로고는 그대로), 다음 화면과 다음 방문에도 유지됨
// 글자 크기 값은 src/index.css의 .intake, .intake.big-text

import { useLayoutEffect, useState } from 'react';
import { Check } from 'lucide-react';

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
    document.documentElement.classList.add('intake');
    document.documentElement.classList.toggle('big-text', big);
  }, [big]);

  const toggle = () => {
    setBig(!big);
    try {
      localStorage.setItem(KEY, big ? '0' : '1');
    } catch {
      // 기억하지 못해도 지금 화면에는 적용됨
    }
  };
  return (
    <button
      type="button"
      aria-pressed={big}
      onClick={toggle}
      className={`flex h-11 shrink-0 items-center gap-1 rounded-full border px-4 text-[17px] font-semibold transition-colors ${
        big ? 'border-navy bg-navy text-white' : 'border-field bg-white text-ink'
      }`}
    >
      {big && <Check className="h-4 w-4 shrink-0" />}
      큰글씨
    </button>
  );
}
