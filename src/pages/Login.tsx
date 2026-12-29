// 로그인 페이지 - 로그인 / 한의원 계정 만들기 / 비밀번호 재설정

import { useState } from 'react';
import {
  DEMO_ACCOUNT,
  MIN_PASSWORD_LENGTH,
  login,
  openSession,
  register,
  resetPassword,
  type PendingLogin,
} from '../lib/auth';
import { importLegacyData } from '../lib/legacyData';

type Mode = 'login' | 'register' | 'reset';

const TITLES: Record<Mode, { title: string; hint: string; submit: string }> = {
  login: { title: '원장 로그인', hint: '회원가입하거나 로그인한 원장님만 사용할 수 있습니다.', submit: '로그인' },
  register: { title: '회원가입', hint: '한의원마다 환자 기록이 따로 보관됩니다.', submit: '회원가입' },
  reset: { title: '비밀번호 재설정', hint: '계정을 만들 때 적어 둔 복구 코드가 필요합니다.', submit: '비밀번호 바꾸고 로그인' },
};

function enterApp(pending: PendingLogin) {
  openSession(pending);
  try {
    importLegacyData();
  } catch {
    alert('이전에 저장한 기록을 계정으로 옮기지 못했습니다. 기록은 지워지지 않았고, 다음 로그인 때 다시 시도합니다.');
  }
}

export function Login() {
  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ id: '', clinicName: '', doctorName: '', recovery: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<(PendingLogin & { recoveryCode: string }) | null>(null);

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (value: string) => setForm((f) => ({ ...f, [name]: value })),
  });

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setForm((f) => ({ ...f, password: '', confirm: '', recovery: '' }));
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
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
      if (mode === 'login') {
        enterApp(await login(form.id, form.password));
        return;
      }
      if (form.password !== form.confirm) throw new Error('비밀번호 두 개가 서로 다릅니다.');
      if (mode === 'register') setCreated(await register(form, form.password));
      else enterApp(await resetPassword(form.id, form.recovery, form.password));
    });

  if (created) return <RecoveryCodeNotice code={created.recoveryCode} onDone={() => enterApp(created)} />;

  const text = TITLES[mode];
  return (
    <LoginFrame title={text.title} hint={text.hint}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {mode === 'register' && (
          <>
            <Field label="한의원명" {...field('clinicName')} autoComplete="organization" />
            <Field label="원장 이름" {...field('doctorName')} autoComplete="name" />
          </>
        )}
        <Field
          label="아이디"
          {...field('id')}
          autoComplete="username"
          hint={mode === 'register' ? '영문, 숫자 3자 이상' : undefined}
        />
        {mode === 'reset' && <Field label="복구 코드" {...field('recovery')} autoComplete="off" />}
        <Field
          label={mode === 'reset' ? '새 비밀번호' : '비밀번호'}
          {...field('password')}
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          hint={mode === 'login' ? undefined : `${MIN_PASSWORD_LENGTH}자 이상`}
        />
        {mode !== 'login' && (
          <Field label="비밀번호 확인" {...field('confirm')} type="password" autoComplete="new-password" />
        )}

        {error && (
          <p role="alert" className="text-sm text-pink">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full px-4 py-3 bg-navy text-white rounded-lg text-sm font-medium disabled:opacity-60"
        >
          {busy ? '확인 중…' : text.submit}
        </button>
      </form>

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

      {mode === 'login' && (
        <div className="mt-6 bg-surface rounded-lg p-4 text-sm text-ink">
          <p className="font-medium">{DEMO_ACCOUNT.clinicName}으로 둘러보기</p>
          <p className="mt-1 text-apricot-ink">
            아이디 {DEMO_ACCOUNT.id} · 비밀번호 {DEMO_ACCOUNT.password}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(async () => enterApp(await login(DEMO_ACCOUNT.id, DEMO_ACCOUNT.password)))}
            className="mt-3 w-full px-4 py-2 border border-border bg-white rounded-lg disabled:opacity-60"
          >
            예시 계정으로 로그인
          </button>
        </div>
      )}
      <p className="mt-4 text-xs text-apricot-ink">
        계정과 환자 기록은 지금 쓰는 이 브라우저에만 저장됩니다. 다른 컴퓨터나 휴대폰에서는 보이지 않습니다.
      </p>
    </LoginFrame>
  );
}

function RecoveryCodeNotice({ code, onDone }: { code: string; onDone: () => void }) {
  const [noted, setNoted] = useState(false);
  return (
    <LoginFrame title="복구 코드를 적어 두세요" hint="비밀번호를 잊었을 때 환자 기록을 다시 열 수 있는 유일한 방법입니다.">
      <p data-testid="recovery-code" className="bg-surface rounded-lg p-4 text-center text-lg font-bold text-navy break-all select-all">
        {code}
      </p>
      <p className="mt-4 text-sm text-ink">
        이 코드는 지금 한 번만 보입니다. 종이에 적어 안전한 곳에 보관해 주세요. 비밀번호와 복구 코드를 모두 잃어버리면 누구도
        기록을 되살릴 수 없습니다.
      </p>
      <label className="flex items-center gap-2 mt-4 text-sm text-ink">
        <input type="checkbox" checked={noted} onChange={(e) => setNoted(e.target.checked)} className="w-5 h-5" />
        복구 코드를 적어 두었습니다
      </label>
      <button
        type="button"
        disabled={!noted}
        onClick={onDone}
        className="mt-4 w-full px-4 py-3 bg-navy text-white rounded-lg text-sm font-medium disabled:opacity-40"
      >
        시작하기
      </button>
    </LoginFrame>
  );
}

function LoginFrame({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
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
  type?: 'text' | 'password';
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
