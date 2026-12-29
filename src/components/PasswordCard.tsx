// 설정 > 한의원 정보: 비밀번호 바꾸기

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { changePassword } from '../lib/auth';

export function PasswordCard() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setMessage({ ok: true, text: '비밀번호를 바꿨습니다. 다른 기기에서는 새 비밀번호로 다시 로그인해 주세요.' });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : '비밀번호를 바꾸지 못했습니다.' });
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'mt-2 w-full px-4 py-2 border border-border rounded-lg text-sm font-normal focus:outline-none focus:ring-2 focus:ring-apricot';

  return (
    <form
      className="bg-white border border-border rounded-card p-4 sm:p-8 mt-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center gap-2 mb-6">
        <KeyRound size={20} className="text-navy" />
        <h2 className="text-lg font-bold text-ink">비밀번호 바꾸기</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block text-sm font-medium text-ink">
          현재 비밀번호
          <input type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-ink">
          새 비밀번호 (8자 이상)
          <input type="password" required autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
        </label>
      </div>
      {message && (
        <p role="status" className={`mt-4 text-sm ${message.ok ? 'text-diet-good' : 'text-pink'}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="mt-4 px-6 py-2 bg-navy text-white rounded-lg text-sm font-medium disabled:opacity-60">
        비밀번호 바꾸기
      </button>
    </form>
  );
}
