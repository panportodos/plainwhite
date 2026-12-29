// 한의원 계정(원장 1명) 로그인
//
// 이 사이트는 서버가 없는 정적 웹사이트입니다. 그래서 계정과 환자 기록은 모두 이 브라우저 안에만 있습니다.
// 대신 환자 기록을 '데이터 열쇠'로 암호화해 두고, 비밀번호(또는 복구 코드)가 있어야만 그 열쇠를 꺼낼 수 있게 합니다.
// 비밀번호 자체는 어디에도 저장하지 않습니다.

import { useSyncExternalStore } from 'react';
import { gcm } from '@noble/ciphers/aes.js';

const ACCOUNTS_KEY = 'dambaek_accounts';
const SESSION_KEY = 'dambaek_session';
const LOGOUT_SIGNAL_KEY = 'dambaek_logout_signal';
const PBKDF2_ITERATIONS = 600_000;
const IDLE_LIMIT_MS = 30 * 60 * 1000; // 30분 동안 쓰지 않으면 자동 로그아웃

export const MIN_PASSWORD_LENGTH = 8;

// 예시 한의원 계정. 저장소가 공개되어 있어 비밀번호가 비밀이 아니므로, 가상의 예시 환자만 담습니다.
export const DEMO_ACCOUNT = {
  id: 'demo',
  password: 'demo1234',
  clinicName: '예시 한의원',
  doctorName: '김예시',
} as const;

export interface Account {
  id: string; // 로그인 아이디
  clinicName: string;
  doctorName: string;
}

interface LockedKey {
  salt: string;
  iterations: number;
  data: string; // 비밀번호나 복구 코드로 잠근 데이터 열쇠
}

interface StoredAccount extends Account {
  byPassword: LockedKey;
  byRecovery: LockedKey;
}

interface Session {
  account: Account;
  key: Uint8Array;
}

// ---------- 암호화 도구 ----------

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
}

function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

function randomBytes(length: number) {
  return crypto.getRandomValues(new Uint8Array(length));
}

function encryptBytes(key: Uint8Array, plain: Uint8Array, label: string): string {
  const nonce = randomBytes(12);
  const cipher = gcm(key, nonce, new TextEncoder().encode(label)).encrypt(plain);
  const out = new Uint8Array(nonce.length + cipher.length);
  out.set(nonce);
  out.set(cipher, nonce.length);
  return toBase64(out);
}

// 열쇠가 틀리거나 내용이 바뀌었으면 오류가 남
function decryptBytes(key: Uint8Array, data: string, label: string): Uint8Array {
  const bytes = fromBase64(data);
  return gcm(key, bytes.subarray(0, 12), new TextEncoder().encode(label)).decrypt(bytes.subarray(12));
}

export function encryptText(key: Uint8Array, text: string, label: string): string {
  return encryptBytes(key, new TextEncoder().encode(text), label);
}

export function decryptText(key: Uint8Array, data: string, label: string): string {
  return new TextDecoder().decode(decryptBytes(key, data, label));
}

async function deriveKey(secret: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, 256);
  return new Uint8Array(bits);
}

async function lockKey(dataKey: Uint8Array, secret: string, id: string): Promise<LockedKey> {
  const salt = randomBytes(16);
  const derived = await deriveKey(secret, salt, PBKDF2_ITERATIONS);
  return { salt: toBase64(salt), iterations: PBKDF2_ITERATIONS, data: encryptBytes(derived, dataKey, `key:${id}`) };
}

async function unlockKey(locked: LockedKey, secret: string, id: string): Promise<Uint8Array | null> {
  const derived = await deriveKey(secret, new Uint8Array(fromBase64(locked.salt)), locked.iterations);
  try {
    return decryptBytes(derived, locked.data, `key:${id}`);
  } catch {
    return null; // 비밀번호(복구 코드)가 틀림
  }
}

// ---------- 계정 목록 ----------

function readAccounts(): StoredAccount[] {
  const data = localStorage.getItem(ACCOUNTS_KEY);
  return data ? JSON.parse(data) : [];
}

function writeAccount(account: StoredAccount): void {
  const others = readAccounts().filter((a) => a.id !== account.id);
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...others, account]));
}

const normalizeId = (id: string) => id.trim().toLowerCase();

// 복구 코드: 헷갈리는 글자(0/O, 1/I/L)를 뺀 20자리
const RECOVERY_LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function makeRecoveryCode(): string {
  let code = '';
  while (code.length < 20) {
    const n = randomBytes(1)[0];
    // 모든 글자가 같은 확률로 나오도록 남는 구간은 버림
    if (n < 256 - (256 % RECOVERY_LETTERS.length)) code += RECOVERY_LETTERS[n % RECOVERY_LETTERS.length];
  }
  return code.match(/.{5}/g)!.join('-');
}

const normalizeRecovery = (code: string) => code.toUpperCase().replace(/[^0-9A-Z]/g, '');

async function buildAccount(info: Account, password: string) {
  const key = randomBytes(32);
  const recoveryCode = makeRecoveryCode();
  const [byPassword, byRecovery] = await Promise.all([
    lockKey(key, password, info.id),
    lockKey(key, normalizeRecovery(recoveryCode), info.id),
  ]);
  const stored: StoredAccount = { ...info, byPassword, byRecovery };
  return { stored, key, recoveryCode };
}

function checkNewPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.`);
  }
}

// ---------- 로그인 상태 ----------

let session: Session | null = restoreSession();
const listeners = new Set<() => void>();

// 새로고침해도 로그인이 유지되도록 이 탭에만 보관 (탭을 닫으면 사라짐)
function restoreSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const account = readAccounts().find((a) => a.id === saved.id);
    if (!account || Date.now() - saved.lastActive > IDLE_LIMIT_MS) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return { account: toPublic(account), key: fromBase64(saved.key) };
  } catch {
    return null;
  }
}

function toPublic({ id, clinicName, doctorName }: Account): Account {
  return { id, clinicName, doctorName };
}

function touchSession(): void {
  if (!session) return;
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ id: session.account.id, key: toBase64(session.key), lastActive: Date.now() }),
  );
}

export interface PendingLogin {
  account: Account;
  key: Uint8Array;
}

// 로그인 화면을 닫고 앱을 엶
export function openSession({ account, key }: PendingLogin): void {
  session = { account: toPublic(account), key };
  touchSession();
  listeners.forEach((l) => l());
}

export function getSession(): Session | null {
  return session;
}

export function isDemoAccount(): boolean {
  return session?.account.id === DEMO_ACCOUNT.id;
}

export function useAccount(): Account | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => session?.account ?? null,
  );
}

// 이 탭을 잠그고 첫 화면으로 이동 (메모리에 남은 환자 정보도 함께 비워짐)
function closeSession(): void {
  session = null;
  sessionStorage.removeItem(SESSION_KEY);
  window.location.replace(import.meta.env.BASE_URL);
}

export function logout(): void {
  if (!session) return;
  // 다른 탭에 열어 둔 같은 계정도 함께 로그아웃
  localStorage.setItem(LOGOUT_SIGNAL_KEY, `${session.account.id}:${Date.now()}`);
  closeSession();
}

// 자동 로그아웃 감시. 정리 함수를 돌려줌
export function watchSession(): () => void {
  let lastActive = Date.now();
  let lastSaved = lastActive;

  const check = () => {
    if (session && Date.now() - lastActive > IDLE_LIMIT_MS) closeSession();
  };
  const onActivity = () => {
    check();
    lastActive = Date.now();
    if (lastActive - lastSaved > 10_000) {
      lastSaved = lastActive;
      touchSession();
    }
  };
  const onStorage = (e: StorageEvent) => {
    if (session && e.key === LOGOUT_SIGNAL_KEY && e.newValue?.startsWith(`${session.account.id}:`)) closeSession();
  };

  const events = ['pointerdown', 'keydown', 'scroll'] as const;
  touchSession();
  events.forEach((name) => window.addEventListener(name, onActivity, { passive: true, capture: true }));
  window.addEventListener('storage', onStorage);
  document.addEventListener('visibilitychange', check);
  const timer = window.setInterval(check, 30_000);
  return () => {
    events.forEach((name) => window.removeEventListener(name, onActivity, { capture: true }));
    window.removeEventListener('storage', onStorage);
    document.removeEventListener('visibilitychange', check);
    window.clearInterval(timer);
  };
}

// ---------- 가입 · 로그인 · 비밀번호 ----------

export async function register(
  info: Account,
  password: string,
): Promise<PendingLogin & { recoveryCode: string }> {
  const account = {
    id: normalizeId(info.id),
    clinicName: info.clinicName.trim(),
    doctorName: info.doctorName.trim(),
  };
  if (!/^[a-z0-9._-]{3,30}$/.test(account.id)) {
    throw new Error('아이디는 영문, 숫자로 3자 이상 30자 이하로 정해 주세요.');
  }
  if (!account.clinicName || !account.doctorName) throw new Error('한의원명과 원장 이름을 입력해 주세요.');
  checkNewPassword(password);
  const taken = () => account.id === DEMO_ACCOUNT.id || readAccounts().some((a) => a.id === account.id);
  if (taken()) throw new Error('이미 쓰고 있는 아이디입니다.');

  const { stored, key, recoveryCode } = await buildAccount(account, password);
  // 만드는 사이 다른 탭에서 같은 아이디를 만들었으면 덮어쓰지 않음
  if (taken()) throw new Error('이미 쓰고 있는 아이디입니다.');
  writeAccount(stored);
  return { account, key, recoveryCode };
}

export async function login(id: string, password: string): Promise<PendingLogin> {
  const loginId = normalizeId(id);
  const stored = readAccounts().find((a) => a.id === loginId);

  // 예시 한의원은 처음 로그인할 때 이 브라우저에 만들어짐
  if (!stored && loginId === DEMO_ACCOUNT.id && password === DEMO_ACCOUNT.password) {
    const demo = toPublic(DEMO_ACCOUNT);
    const created = await buildAccount(demo, password);
    writeAccount(created.stored);
    return { account: demo, key: created.key };
  }

  const key = stored && (await unlockKey(stored.byPassword, password, loginId));
  if (!stored || !key) throw new Error('아이디 또는 비밀번호가 맞지 않습니다.');
  return { account: toPublic(stored), key };
}

export async function resetPassword(id: string, recoveryCode: string, newPassword: string): Promise<PendingLogin> {
  checkNewPassword(newPassword);
  const loginId = normalizeId(id);
  const stored = readAccounts().find((a) => a.id === loginId);
  const key = stored && (await unlockKey(stored.byRecovery, normalizeRecovery(recoveryCode), loginId));
  if (!stored || !key) throw new Error('아이디 또는 복구 코드가 맞지 않습니다.');
  writeAccount({ ...stored, byPassword: await lockKey(key, newPassword, loginId) });
  return { account: toPublic(stored), key };
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  checkNewPassword(newPassword);
  const stored = readAccounts().find((a) => a.id === session?.account.id);
  const key = stored && (await unlockKey(stored.byPassword, currentPassword, stored.id));
  if (!stored || !key) throw new Error('현재 비밀번호가 맞지 않습니다.');
  writeAccount({ ...stored, byPassword: await lockKey(key, newPassword, stored.id) });
}
