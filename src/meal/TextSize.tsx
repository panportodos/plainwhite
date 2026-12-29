// 글자 크기 조절. 화면 전체가 함께 커지고, 고른 크기는 이 휴대폰이 기억함

import { useLayoutEffect, useState } from 'react';

const SIZES = [112.5, 137.5, 162.5]; // 브라우저 기본 글자 크기의 몇 %
const KEY = 'meal_text_size';

function load(): number {
  try {
    const saved = Number(localStorage.getItem(KEY));
    return SIZES[saved] ? saved : 0;
  } catch {
    return 0;
  }
}

export function TextSize() {
  const [size, setSize] = useState(load);
  useLayoutEffect(() => {
    document.documentElement.style.fontSize = `${SIZES[size]}%`;
  }, [size]);

  const change = (next: number) => {
    setSize(next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // 기억하지 못해도 지금 화면에는 적용됨
    }
  };
  const button = 'min-h-12 px-3 border-2 border-ink rounded-lg font-bold text-ink disabled:opacity-30';
  return (
    <div role="group" aria-label="글자 크기" className="flex gap-2">
      <button type="button" onClick={() => change(size - 1)} disabled={size === 0} className={button}>
        작게
      </button>
      <button type="button" onClick={() => change(size + 1)} disabled={size === SIZES.length - 1} className={button}>
        글자 크게
      </button>
    </div>
  );
}
