import type { ButtonHTMLAttributes } from 'react';

// 환자 화면의 버튼. plain은 덜 중요한 버튼
export function BigButton({ plain, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { plain?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex w-full min-h-15 items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-xl font-semibold tracking-tight transition-colors disabled:opacity-40 ${
        plain ? 'border border-field bg-white text-ink active:bg-surface' : 'bg-navy text-white active:bg-apricot-ink'
      } ${className}`}
    />
  );
}
