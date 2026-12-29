import type { ButtonHTMLAttributes } from 'react';

// 어르신용 화면의 큰 버튼. plain은 덜 중요한 버튼
export function BigButton({ plain, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { plain?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex w-full min-h-16 items-center justify-center gap-3 px-4 py-3 rounded-lg text-2xl font-bold disabled:opacity-40 ${
        plain ? 'border-2 border-ink bg-white text-ink' : 'bg-navy text-white'
      } ${className}`}
    />
  );
}
