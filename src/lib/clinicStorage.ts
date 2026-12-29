// 로그인한 한의원의 기록 저장소
//
// localStorage와 사용법(getItem, setItem)이 같습니다. 그래서 화면 코드는 저장 위치를 몰라도 됩니다.
// - 실제 한의원: 로그인할 때 서버에서 모두 불러와 메모리에 두고, 바뀐 기록만 서버에 저장
// - 예시 한의원: 브라우저마다 따로 만든 익명 계정으로 서버에 저장. 서버에 연결하지 못하면 이 브라우저의 localStorage에 저장
//
// 환자 정보를 다루는 코드는 localStorage를 직접 쓰지 말고 storage.ts의 함수를 쓰세요.

import { useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

const LIST_KINDS: Record<string, string> = {
  dambaek_patients: 'patient',
  dambaek_inbody: 'inbody',
  dambaek_meals: 'meal',
  dambaek_schedule: 'schedule',
};
const SETTINGS_NAME = 'dambaek_engagement_settings';
const DEMO_NAMES = [...Object.keys(LIST_KINDS), SETTINGS_NAME];

const TABLE = 'clinic_records';
const PAGE = 500;
const RETRY_MS = 10_000;

type Mode = 'closed' | 'demo' | 'server';
type Rows = Map<string, string>; // 기록 번호 → 내용(JSON)
interface Change {
  kind: string;
  id: string;
  json: string | null; // null이면 삭제
}

export type SaveStatus = 'saved' | 'saving' | 'error';

let mode: Mode = 'closed';
let server: SupabaseClient | null = null; // 지금 로그인한 계정의 서버 연결
let serverDemo = false; // 예시 계정이 서버를 쓰는 중
let tables = new Map<string, Rows>(); // 종류 → 기록들
let pending = new Map<string, Change>(); // 아직 서버에 저장하지 못한 변경
let edits = 0; // 불러오는 사이에 바뀐 것이 있는지 확인하는 번호
let flushing: Promise<void> | null = null;
let retryTimer: number | undefined;

let status: SaveStatus = 'saved';
const listeners = new Set<() => void>();

function setStatus(next: SaveStatus): void {
  if (status === next) return;
  status = next;
  listeners.forEach((l) => l());
}

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
  );
}

// ---------- 열기 · 닫기 ----------

export function openDemoStorage(): void {
  mode = 'demo';
}

export async function openServerStorage(client: SupabaseClient, demo = false): Promise<void> {
  server = client;
  tables = await fetchAll();
  serverDemo = demo;
  mode = 'server';
}

// 서버에 저장하는 중이면 그 연결, 이 브라우저에만 저장하는 중이면 null
export const currentServer = () => (mode === 'server' ? server : null);

export function closeStorage(): void {
  mode = 'closed';
  server = null;
  serverDemo = false;
  tables = new Map();
  pending = new Map();
  window.clearTimeout(retryTimer);
  setStatus('saved');
}

async function fetchAll(): Promise<Map<string, Rows>> {
  const result = new Map<string, Rows>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await server!
      .from(TABLE)
      .select('kind, id, data')
      .order('created_at')
      .order('kind')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const row of data) {
      if (!result.has(row.kind)) result.set(row.kind, new Map());
      result.get(row.kind)!.set(row.id, JSON.stringify(row.data));
    }
    if (data.length < PAGE) return result;
  }
}

const snapshot = (all: Map<string, Rows>) => JSON.stringify([...all].map(([kind, rows]) => [kind, [...rows]]).sort());

// 다른 기기에서 저장한 기록을 가져옴. 바뀐 것이 있으면 true
// 아직 저장 중인 변경이 있으면 건드리지 않음
export async function refreshFromServer(): Promise<boolean> {
  if (mode !== 'server' || pending.size > 0) return false;
  const before = edits;
  try {
    const fresh = await fetchAll();
    if (mode !== 'server' || edits !== before || pending.size > 0) return false;
    const changed = snapshot(fresh) !== snapshot(tables);
    tables = fresh;
    return changed;
  } catch {
    return false; // 인터넷이 잠깐 끊긴 경우. 다음에 다시 가져옴
  }
}

// QR 화면에서 방금 입력한 식단, 인바디와 새 환자만 가져옴. 새로 온 것이 있으면 true
// 번호만 먼저 받고 처음 보는 기록만 내용을 받음 (사진이 커서)
export async function fetchNewEntries(): Promise<boolean> {
  if (mode !== 'server') return false;
  const before = edits;
  const kinds = ['patient', 'meal', 'inbody']; // 환자를 먼저 받아야 누구의 기록인지 알 수 있음
  const found: { kind: string; id: string; json: string }[] = [];
  for (const kind of kinds) {
    const list = await server!
      .from(TABLE)
      .select('id')
      .eq('kind', kind)
      .order('created_at', { ascending: false })
      .limit(100);
    if (list.error) throw list.error;
    const missing = list.data.map((row) => row.id as string).filter((id) => !tables.get(kind)?.has(id));
    if (missing.length === 0) continue;
    const rows = await server!.from(TABLE).select('id, data').eq('kind', kind).in('id', missing);
    if (rows.error) throw rows.error;
    for (const row of rows.data) found.push({ kind, id: row.id, json: JSON.stringify(row.data) });
  }
  // 받는 사이에 이 화면에서 지운 기록이 되살아나지 않도록, 바뀐 것이 있으면 다음 확인 때 다시 받음
  if (mode !== 'server' || edits !== before) return false;
  for (const { kind, id, json } of found) {
    if (!tables.has(kind)) tables.set(kind, new Map());
    tables.get(kind)!.set(id, json);
  }
  return found.length > 0;
}

// ---------- 서버에 저장 ----------

async function sendChanges(changes: Change[]): Promise<void> {
  const upserts = changes.filter((c) => c.json !== null);
  // 식단 사진처럼 큰 기록이 있어 나눠서 보냄
  for (let i = 0; i < upserts.length; i += 50) {
    const rows = upserts.slice(i, i + 50).map((c) => ({ kind: c.kind, id: c.id, data: JSON.parse(c.json!) }));
    const { error } = await server!.from(TABLE).upsert(rows, { onConflict: 'owner,kind,id' });
    if (error) throw error;
  }
  for (const c of changes.filter((x) => x.json === null)) {
    const { error } = await server!.from(TABLE).delete().eq('kind', c.kind).eq('id', c.id);
    if (error) throw error;
  }
}

async function runFlush(): Promise<void> {
  window.clearTimeout(retryTimer);
  setStatus('saving');
  try {
    while (pending.size > 0) {
      const batch = [...pending];
      await sendChanges(batch.map(([, change]) => change));
      // 보내는 사이 같은 기록이 또 바뀌었으면 남겨 두고 다시 보냄
      for (const [key, change] of batch) if (pending.get(key) === change) pending.delete(key);
    }
    setStatus('saved');
  } catch {
    if (mode !== 'server') return;
    setStatus('error');
    retryTimer = window.setTimeout(() => void flushChanges(), RETRY_MS);
  }
}

// 밀린 변경을 모두 저장. 다 저장됐으면 true
export async function flushChanges(): Promise<boolean> {
  if (pending.size > 0 || flushing) {
    flushing ??= runFlush().finally(() => {
      flushing = null;
    });
    await flushing;
  }
  return pending.size === 0;
}

function change(kind: string, id: string, json: string | null): void {
  if (!tables.has(kind)) tables.set(kind, new Map());
  const rows = tables.get(kind)!;
  if (json === null) rows.delete(id);
  else rows.set(id, json);
  pending.set(`${kind}:${id}`, { kind, id, json });
  edits++;
}

// ---------- localStorage와 같은 사용법 ----------

export const clinicStorage = {
  getItem(name: string): string | null {
    if (mode === 'closed') throw new Error('로그인이 필요합니다.');
    if (mode === 'demo') return localStorage.getItem(name);
    if (name === SETTINGS_NAME) return tables.get('settings')?.get(name) ?? null;
    const rows = tables.get(LIST_KINDS[name]);
    // 예시 계정을 서버에서 처음 여는 때: 전에 이 브라우저에 저장한 예시 기록이 있으면 이어서 씀
    if (!rows && serverDemo) return localStorage.getItem(name);
    return `[${rows ? [...rows.values()].join(',') : ''}]`;
  },

  setItem(name: string, text: string): void {
    if (mode === 'closed') throw new Error('로그인이 필요합니다.');
    if (mode === 'demo') {
      localStorage.setItem(name, text);
      return;
    }
    if (name === SETTINGS_NAME) {
      change('settings', name, JSON.stringify(JSON.parse(text)));
    } else {
      const kind = LIST_KINDS[name];
      if (!kind) throw new Error(`알 수 없는 기록 종류입니다: ${name}`);
      // 목록 전체를 받지만, 달라진 기록만 골라 서버로 보냄
      const old = tables.get(kind) ?? new Map<string, string>();
      const next: Rows = new Map((JSON.parse(text) as { id: string }[]).map((r) => [r.id, JSON.stringify(r)]));
      for (const id of [...old.keys()]) if (!next.has(id)) change(kind, id, null);
      for (const [id, json] of next) if (!sameJson(old.get(id), json)) change(kind, id, json);
    }
    void flushChanges();
  },
};

// 서버(jsonb)를 거치면 항목 순서가 바뀌므로 순서와 상관없이 비교
function sameJson(a: string | undefined, b: string): boolean {
  return a === b || (a !== undefined && sortKeys(JSON.parse(a)) === sortKeys(JSON.parse(b)));
}

function sortKeys(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)))
      : v,
  );
}

// 로그인한 한의원의 기록을 모두 지움 (예시 한의원은 처음 예시 환자로 돌아감)
export async function clearClinicRecords(): Promise<void> {
  if (mode === 'demo') {
    DEMO_NAMES.forEach((name) => localStorage.removeItem(name));
    return;
  }
  if (mode !== 'server') throw new Error('로그인이 필요합니다.');
  if (!(await flushChanges())) throw new Error('저장하지 못한 변경이 있어 초기화할 수 없습니다.');
  const { error } = await server!.from(TABLE).delete().neq('id', '');
  if (error) throw new Error('서버에 연결하지 못해 초기화하지 못했습니다. 다시 시도해 주세요.');
  tables = new Map();
  if (serverDemo) DEMO_NAMES.forEach((name) => localStorage.removeItem(name));
}

// 저장이 끝나기 전에 창을 닫으려 하면 브라우저가 한 번 더 물어보게 함
window.addEventListener('beforeunload', (e) => {
  if (pending.size > 0) e.preventDefault();
});
