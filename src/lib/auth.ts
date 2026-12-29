// 한의원 계정(원장 1명) 로그인
//
// - 실제 한의원: 이메일과 비밀번호로 서버(Supabase)에 로그인. 여러 기기에서 같은 기록을 봄
// - 예시 한의원: 비밀번호를 누구나 아는 계정. 브라우저마다 서버에 익명 계정을 따로 만들어, 다른 사람이 입력한 기록은 보이지 않음

import { useSyncExternalStore } from 'react';
import { isAuthRetryableFetchError, type User } from '@supabase/supabase-js';
import { closeStorage, flushChanges, openDemoStorage, openServerStorage } from './clinicStorage';
import { demoSupabase, openedFromBadLink, openedFromResetLink, supabase } from './supabase';

const DEMO_SESSION_KEY = 'dambaek_demo_session';
const LAST_ACTIVE_KEY = 'dambaek_last_active';
const LOGOUT_SIGNAL_KEY = 'dambaek_logout_signal';
const IDLE_LIMIT_MS = 30 * 60 * 1000; // 30분 동안 쓰지 않으면 자동 로그아웃

export const MIN_PASSWORD_LENGTH = 8;
export const serverReady = supabase !== null;

export const DEMO_ACCOUNT = {
  id: 'demo',
  password: 'demo1234',
  clinicName: '단백한의원',
  doctorName: '김단백',
} as const;

export interface Account {
  id: string;
  clinicName: string;
  doctorName: string;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut'; notice?: string }
  | { status: 'loadFailed' } // 로그인은 됐지만 기록을 불러오지 못함
  | { status: 'newPassword' } // 재설정 메일의 링크로 들어옴
  | { status: 'ready'; account: Account };

let state: AuthState = { status: 'loading' };
const listeners = new Set<() => void>();

function setState(next: AuthState): void {
  state = next;
  listeners.forEach((l) => l());
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export function useAccount(): Account | null {
  const auth = useAuth();
  return auth.status === 'ready' ? auth.account : null;
}

export function isDemoAccount(): boolean {
  return state.status === 'ready' && state.account.id === DEMO_ACCOUNT.id;
}

// ---------- 들어가기 ----------

const touch = () => sessionStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));

async function openDemo(): Promise<void> {
  setState({ status: 'loading' });
  try {
    await openDemoServer();
  } catch {
    openDemoStorage(); // 서버에 연결하지 못해도 둘러볼 수 있도록 이 브라우저에 저장
  }
  sessionStorage.setItem(DEMO_SESSION_KEY, '1');
  touch();
  const { id, clinicName, doctorName } = DEMO_ACCOUNT;
  setState({ status: 'ready', account: { id, clinicName, doctorName } });
}

async function openDemoServer(): Promise<void> {
  if (!demoSupabase) throw new Error('no server');
  const { data, error } = await demoSupabase.auth.getSession();
  // 인터넷이 잠깐 끊긴 것이면 쓰던 익명 계정을 새 계정으로 바꾸지 않음
  if (error && isAuthRetryableFetchError(error)) throw error;
  if (!data.session) {
    const { clinicName, doctorName } = DEMO_ACCOUNT;
    const created = await demoSupabase.auth.signInAnonymously({
      options: { data: { clinic_name: clinicName, doctor_name: doctorName } },
    });
    if (created.error || !created.data.session) throw created.error ?? new Error('no session');
  }
  await openServerStorage(demoSupabase, true);
}

async function openClinic(user: User): Promise<void> {
  setState({ status: 'loading' });
  try {
    await openServerStorage(supabase!);
  } catch {
    setState({ status: 'loadFailed' });
    return;
  }
  touch();
  setState({
    status: 'ready',
    account: {
      id: user.id,
      clinicName: String(user.user_metadata.clinic_name ?? '우리 한의원'),
      doctorName: String(user.user_metadata.doctor_name ?? ''),
    },
  });
}

// 새로고침했을 때 이어서 쓰기
// (개발 모드에서 두 번 불려도 한 번만 실행)
let restoring: Promise<void> | null = null;
export function restoreSession(): Promise<void> {
  return (restoring ??= doRestore().catch(() => setState({ status: 'loadFailed' })));
}

async function doRestore(): Promise<void> {
  const idle = Date.now() - Number(sessionStorage.getItem(LAST_ACTIVE_KEY) ?? Date.now()) > IDLE_LIMIT_MS;
  if (sessionStorage.getItem(DEMO_SESSION_KEY)) {
    if (!idle) return openDemo();
    sessionStorage.removeItem(DEMO_SESSION_KEY);
  }
  if (!supabase) return setState({ status: 'signedOut' });

  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    const notice = openedFromBadLink ? '메일의 링크가 만료되었거나 이미 사용되었습니다. 다시 요청해 주세요.' : undefined;
    return setState({ status: 'signedOut', notice });
  }
  if (openedFromResetLink) return setState({ status: 'newPassword' });
  if (idle) {
    await supabase.auth.signOut({ scope: 'local' });
    return setState({ status: 'signedOut' });
  }
  await openClinic(data.session.user);
}

supabase?.auth.onAuthStateChange((event) => {
  // 로그인이 서버에서 끊긴 경우 (예: 비밀번호를 바꿔 다른 기기가 로그아웃됨)
  if (event === 'SIGNED_OUT' && state.status === 'ready' && !isDemoAccount()) leave();
});

// ---------- 가입 · 로그인 · 비밀번호 ----------

const ERROR_TEXT: Record<string, string> = {
  invalid_credentials: '이메일 또는 비밀번호가 맞지 않습니다.',
  email_not_confirmed: '가입 확인 메일의 링크를 먼저 눌러 주세요.',
  user_already_exists: '이미 가입한 이메일입니다. 로그인해 주세요.',
  email_exists: '이미 가입한 이메일입니다. 로그인해 주세요.',
  weak_password: '비밀번호가 너무 쉽습니다. 더 길고 어려운 비밀번호로 정해 주세요.',
  same_password: '지금과 다른 비밀번호로 정해 주세요.',
  current_password_invalid: '현재 비밀번호가 맞지 않습니다.',
  email_address_invalid: '이메일 주소를 확인해 주세요.',
  validation_failed: '이메일 주소를 확인해 주세요.',
  signup_disabled: '지금은 새로 가입할 수 없습니다.',
  email_address_not_authorized: '아직 이 주소로는 메일을 보낼 수 없습니다. 담백보감 운영자에게 문의해 주세요.',
  over_email_send_rate_limit: '메일을 너무 자주 보냈습니다. 한 시간 뒤 다시 시도해 주세요.',
  over_request_rate_limit: '시도가 너무 많았습니다. 잠시 뒤 다시 시도해 주세요.',
};

function fail(error: { code?: string; status?: number }): never {
  const known = error.code && ERROR_TEXT[error.code];
  throw new Error(known || '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', { cause: error });
}

function requireServer() {
  if (!supabase) throw new Error('회원가입과 로그인은 준비 중입니다. 지금은 예시 한의원으로 둘러봐 주세요.');
  return supabase;
}

export function checkNewPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.`);
  }
}

export async function login(id: string, password: string): Promise<void> {
  const email = id.trim().toLowerCase();
  if (email === DEMO_ACCOUNT.id) {
    if (password !== DEMO_ACCOUNT.password) throw new Error(ERROR_TEXT.invalid_credentials);
    return openDemo();
  }
  const { data, error } = await requireServer().auth.signInWithPassword({ email, password });
  if (error) fail(error);
  await openClinic(data.user);
}

// 바로 시작하면 null, 메일 확인이 필요하면 안내 문구를 돌려줌
export async function register(form: {
  email: string;
  password: string;
  clinicName: string;
  doctorName: string;
}): Promise<string | null> {
  const clinic_name = form.clinicName.trim();
  const doctor_name = form.doctorName.trim();
  if (!clinic_name || !doctor_name) throw new Error('한의원명과 원장 이름을 입력해 주세요.');
  checkNewPassword(form.password);
  const { data, error } = await requireServer().auth.signUp({
    email: form.email.trim().toLowerCase(),
    password: form.password,
    options: { data: { clinic_name, doctor_name }, emailRedirectTo: appUrl() },
  });
  if (error) fail(error);
  if (!data.session || !data.user) return '확인 메일을 보냈습니다. 메일의 링크를 누르면 가입이 끝납니다.';
  await openClinic(data.user);
  return null;
}

const appUrl = () => window.location.origin + import.meta.env.BASE_URL;

export async function sendResetMail(email: string): Promise<void> {
  const { error } = await requireServer().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: appUrl(),
  });
  if (error) fail(error);
}

// 재설정 메일로 들어와 새 비밀번호를 정함
export async function setNewPassword(password: string): Promise<void> {
  checkNewPassword(password);
  const { data, error } = await requireServer().auth.updateUser({ password });
  if (error) fail(error);
  await openClinic(data.user);
}

export async function changePassword(currentPassword: string, password: string): Promise<void> {
  checkNewPassword(password);
  const server = requireServer();
  const { data } = await server.auth.getUser();
  if (!data.user?.email) throw new Error('다시 로그인한 뒤 시도해 주세요.');
  // 자리를 비운 사이 다른 사람이 바꾸지 못하도록 현재 비밀번호를 먼저 확인
  const check = await server.auth.signInWithPassword({ email: data.user.email, password: currentPassword });
  if (check.error?.code === 'invalid_credentials') throw new Error(ERROR_TEXT.current_password_invalid);
  if (check.error) fail(check.error);
  const { error } = await server.auth.updateUser({ password });
  if (error) fail(error);
  await server.auth.signOut({ scope: 'others' });
}

// ---------- 나가기 ----------

// 첫 화면으로 이동하면서 메모리에 남은 환자 정보를 비움
function leave(): void {
  sessionStorage.removeItem(DEMO_SESSION_KEY);
  sessionStorage.removeItem(LAST_ACTIVE_KEY);
  closeStorage();
  window.location.replace(import.meta.env.BASE_URL);
}

async function closeSession(): Promise<void> {
  const demo = isDemoAccount();
  setState({ status: 'loading' });
  if (!demo) await supabase?.auth.signOut({ scope: 'local' });
  leave();
}

export async function logout(): Promise<void> {
  if (state.status === 'ready') {
    const saved = await flushChanges();
    if (!saved && !confirm('아직 서버에 저장하지 못한 기록이 있습니다. 로그아웃하면 그 기록이 사라집니다. 그래도 로그아웃할까요?')) {
      return;
    }
    // 이 브라우저의 다른 탭에 열어 둔 같은 계정도 함께 로그아웃
    if (state.status === 'ready') localStorage.setItem(LOGOUT_SIGNAL_KEY, `${state.account.id}:${Date.now()}`);
  }
  await closeSession();
}

// 자동 로그아웃 감시. 정리 함수를 돌려줌
export function watchSession(): () => void {
  let lastActive = Date.now();
  let lastSaved = lastActive;

  const check = async () => {
    if (state.status !== 'ready' || Date.now() - lastActive <= IDLE_LIMIT_MS) return;
    // 저장하지 못한 기록이 있으면 잃지 않도록 저장될 때까지 기다림
    if (await flushChanges()) await closeSession();
  };
  const onActivity = () => {
    if (Date.now() - lastActive > IDLE_LIMIT_MS) return void check();
    lastActive = Date.now();
    if (lastActive - lastSaved > 10_000) {
      lastSaved = lastActive;
      touch();
    }
  };
  const onStorage = (e: StorageEvent) => {
    if (state.status !== 'ready' || e.key !== LOGOUT_SIGNAL_KEY) return;
    if (e.newValue?.startsWith(`${state.account.id}:`)) void flushChanges().then(closeSession);
  };
  const onVisible = () => void check();

  const events = ['pointerdown', 'keydown', 'scroll'] as const;
  events.forEach((name) => window.addEventListener(name, onActivity, { passive: true, capture: true }));
  window.addEventListener('storage', onStorage);
  document.addEventListener('visibilitychange', onVisible);
  const timer = window.setInterval(onVisible, 30_000);
  return () => {
    events.forEach((name) => window.removeEventListener(name, onActivity, { capture: true }));
    window.removeEventListener('storage', onStorage);
    document.removeEventListener('visibilitychange', onVisible);
    window.clearInterval(timer);
  };
}
