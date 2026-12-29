// 로그인 페이지 - 로그인 / 회원가입 / 비밀번호 재설정

import { useState } from 'react';
import {
  DEMO_ACCOUNT,
  MIN_PASSWORD_LENGTH,
  login,
  logout,
  register,
  sendResetMail,
  serverReady,
  setNewPassword,
  useAuth,
} from '../lib/auth';

type Mode = 'login' | 'register' | 'reset' | 'newPassword';

const TITLES: Record<Mode, { title: string; hint: string; submit: string }> = {
  login: { title: '원장 로그인', hint: '회원가입하거나 로그인한 원장님만 사용할 수 있습니다.', submit: '로그인' },
  register: { title: '회원가입', hint: '한의원마다 환자 기록이 따로 보관됩니다.', submit: '회원가입' },
  reset: { title: '비밀번호 재설정', hint: '가입한 이메일로 재설정 링크를 보내 드립니다.', submit: '재설정 메일 받기' },
  newPassword: { title: '새 비밀번호 정하기', hint: '앞으로 쓸 비밀번호를 입력해 주세요.', submit: '바꾸고 시작하기' },
};

export function Login() {
  const auth = useAuth();
  const [chosen, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ email: '', clinicName: '', doctorName: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  if (auth.status === 'loading' && !busy) {
    return <LoginFrame title="불러오는 중…" hint="잠시만 기다려 주세요." />;
  }
  if (auth.status === 'loadFailed') {
    return (
      <LoginFrame title="기록을 불러오지 못했습니다" hint="인터넷 연결을 확인하고 다시 시도해 주세요. 저장된 기록은 서버에 그대로 있습니다.">
        <button type="button" onClick={() => window.location.reload()} className={PRIMARY_BUTTON}>
          다시 시도
        </button>
        <button type="button" onClick={() => void logout()} className="mt-3 w-full py-2 text-sm text-navy underline">
          로그아웃
        </button>
      </LoginFrame>
    );
  }

  const mode = auth.status === 'newPassword' ? 'newPassword' : chosen;
  const text = TITLES[mode];
  const linkNotice = auth.status === 'signedOut' ? auth.notice : undefined;

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (value: string) => setForm((f) => ({ ...f, [name]: value })),
  });

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setNotice('');
    setForm((f) => ({ ...f, password: '', confirm: '' }));
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : '문제가 생겼습니다. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      if (mode === 'login') return login(form.email, form.password);
      if (mode === 'reset') {
        await sendResetMail(form.email);
        setNotice('가입한 이메일이면 재설정 링크가 도착합니다. 메일함을 확인해 주세요.');
        return;
      }
      if (form.password !== form.confirm) throw new Error('비밀번호 두 개가 서로 다릅니다.');
      if (mode === 'newPassword') return setNewPassword(form.password);
      const message = await register(form);
      if (message) {
        switchMode('login');
        setNotice(message);
      }
    });

  return (
    <LoginFrame title={text.title} hint={text.hint}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {mode === 'register' && (
          <>
            <Field label="한의원명" {...field('clinicName')} autoComplete="organization" />
            <Field label="원장 이름" {...field('doctorName')} autoComplete="name" />
          </>
        )}
        {mode !== 'newPassword' && (
          <Field
            label={mode === 'login' ? '이메일 (예시 한의원은 demo)' : '이메일'}
            {...field('email')}
            type={mode === 'login' ? 'text' : 'email'}
            autoComplete="username"
          />
        )}
        {mode !== 'reset' && (
          <Field
            label={mode === 'newPassword' ? '새 비밀번호' : '비밀번호'}
            {...field('password')}
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            hint={mode === 'login' ? undefined : `${MIN_PASSWORD_LENGTH}자 이상`}
          />
        )}
        {(mode === 'register' || mode === 'newPassword') && (
          <Field label="비밀번호 확인" {...field('confirm')} type="password" autoComplete="new-password" />
        )}

        {(error || linkNotice) && (
          <p role="alert" className="text-sm text-pink">
            {error || linkNotice}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-diet-good">
            {notice}
          </p>
        )}

        <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
          {busy ? '확인 중…' : text.submit}
        </button>
      </form>

      {mode !== 'newPassword' && (
        <div className="flex flex-wrap justify-between gap-2 mt-4 text-sm text-navy">
          {mode === 'login' ? (
            <>
              <button type="button" className="py-1 underline" onClick={() => switchMode('register')}>
                회원가입
              </button>
              <button type="button" className="py-1 underline" onClick={() => switchMode('reset')}>
                비밀번호를 잊었어요
              </button>
            </>
          ) : (
            <button type="button" className="py-1 underline" onClick={() => switchMode('login')}>
              로그인으로 돌아가기
            </button>
          )}
        </div>
      )}

      {mode === 'login' && (
        <div className="mt-6 bg-surface rounded-lg p-4 text-sm text-ink">
          <p className="font-medium">{DEMO_ACCOUNT.clinicName}으로 둘러보기</p>
          <p className="mt-1 text-apricot-ink">
            아이디 {DEMO_ACCOUNT.id} · 비밀번호 {DEMO_ACCOUNT.password}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => login(DEMO_ACCOUNT.id, DEMO_ACCOUNT.password))}
            className="mt-3 w-full px-4 py-2 border border-border bg-white rounded-lg disabled:opacity-60"
          >
            예시 계정으로 로그인
          </button>
        </div>
      )}
      {!serverReady && (
        <p className="mt-4 text-xs text-apricot-ink">회원가입은 준비 중입니다. 지금은 예시 한의원으로 둘러보실 수 있습니다.</p>
      )}
    </LoginFrame>
  );
}

const PRIMARY_BUTTON = 'w-full px-4 py-3 bg-navy text-white rounded-lg text-sm font-medium disabled:opacity-60';

function LoginFrame({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-white border border-border rounded-card p-6 sm:p-8">
        <p className="text-sm font-medium text-apricot-ink">담백보감</p>
        <h1 className="text-2xl font-medium text-ink mt-1">{title}</h1>
        <p className="text-sm text-apricot-ink mt-1 mb-6">{hint}</p>
        {children}
      </div>
    </main>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  type = 'text',
  autoComplete,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'password';
  autoComplete: string;
}) {
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      {hint && <span className="ml-2 text-xs font-normal text-apricot-ink">{hint}</span>}
      <input
        type={type}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoCapitalize="none"
        className="mt-2 w-full px-4 py-2 border border-border rounded-lg text-sm font-normal focus:outline-none focus:ring-2 focus:ring-apricot"
      />
    </label>
  );
}
