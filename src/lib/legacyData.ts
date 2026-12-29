// 로그인 기능이 생기기 전에 이 브라우저에 암호화 없이 저장된 기록을 계정 안으로 옮김
//
// - 예시 환자(P001~P008)와 그 기록 → 예시 한의원 계정
// - 그 밖의 환자와 기록, Claude API 키 → 처음 로그인한 실제 한의원 계정
// 새 위치에 저장이 끝난 것만 옛 위치에서 지웁니다.

import { isDemoAccount } from './auth';
import { MOCK_PATIENTS } from './mockData';
import { secureStorage } from './secureStorage';

const RECORD_LISTS = [
  { name: 'dambaek_patients', patientKey: 'id' },
  { name: 'dambaek_inbody', patientKey: 'patientId' },
  { name: 'dambaek_meals', patientKey: 'patientId' },
  { name: 'dambaek_schedule', patientKey: 'patientId' },
] as const;
const API_KEY = 'dambaek_claude_api_key';

type Row = Record<string, unknown>;

export function importLegacyData(): void {
  const demo = isDemoAccount();
  const sampleIds = new Set<unknown>(MOCK_PATIENTS.map((p) => p.id));

  for (const { name, patientKey } of RECORD_LISTS) {
    const old = localStorage.getItem(name);
    if (!old) continue;
    const rows: Row[] = JSON.parse(old);
    const existing: Row[] = JSON.parse(secureStorage.getItem(name) ?? '[]');
    const usedIds = new Set(existing.map((r) => r.id));
    // 번호가 이미 쓰이고 있는 기록은 옮기지 않고 옛 위치에 그대로 둠
    const movable = (r: Row) => sampleIds.has(r[patientKey]) === demo && !usedIds.has(r.id);
    const mine = rows.filter(movable);
    const rest = rows.filter((r) => !movable(r));

    if (mine.length > 0) secureStorage.setItem(name, JSON.stringify([...existing, ...mine]));
    if (rest.length > 0) localStorage.setItem(name, JSON.stringify(rest));
    else localStorage.removeItem(name);
  }

  const apiKey = localStorage.getItem(API_KEY);
  if (apiKey && !demo) {
    if (!secureStorage.getItem(API_KEY)) secureStorage.setItem(API_KEY, apiKey);
    localStorage.removeItem(API_KEY);
  }
}
