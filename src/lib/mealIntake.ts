// 환자가 QR로 입력한 식단과 데스크에서 올린 인바디를 원장 화면에서 실시간으로 받음
// 표와 접근 규칙: supabase/migrations/20261229070000_meal_intake.sql, 20261229100000_inbody_intake.sql

import { useEffect, useState } from 'react';
import { isDemoAccount } from './auth';
import { currentServer, fetchNewEntries } from './clinicStorage';

const CHECK_MS = 20_000; // 실시간 연결이 끊겨도 놓치지 않도록 다시 확인하는 간격

export type IntakeStatus = 'connecting' | 'live' | 'offline';

// version은 새 환자나 식단, 인바디가 들어올 때마다 바뀌는 번호
export function useMealIntake(): { version: number; status: IntakeStatus } {
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<IntakeStatus>('connecting');

  useEffect(() => {
    const server = currentServer();
    // 서버를 쓰지 못하는 예시 계정: 같은 브라우저의 다른 탭에서 입력한 식단
    if (!server) {
      const onStorage = (e: StorageEvent) => {
        if (['dambaek_meals', 'dambaek_inbody', 'dambaek_patients'].includes(e.key ?? '')) setVersion((v) => v + 1);
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    }

    let subscribed = false;
    let closed = false;
    const check = async () => {
      try {
        const added = await fetchNewEntries();
        if (closed) return;
        if (added) setVersion((v) => v + 1);
        setStatus(subscribed ? 'live' : 'connecting');
      } catch {
        if (!closed) setStatus('offline');
      }
    };
    const channel = server
      .channel('meal-intake')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_intake_signals' }, () => void check())
      .subscribe((state) => {
        subscribed = state === 'SUBSCRIBED';
        void check(); // 연결되는 사이에 들어온 식단까지 가져옴
      });
    const timer = window.setInterval(() => void check(), CHECK_MS);
    return () => {
      closed = true;
      window.clearInterval(timer);
      void server.removeChannel(channel);
    };
  }, []);

  return { version, status: currentServer() ? status : 'live' };
}

// 우리 한의원의 QR 두 가지. 번호가 서로 달라서 환자용 QR로는 인바디를 올릴 수 없음
export type IntakeKind = 'meal' | 'inbody';
const CODE_FUNCTION: Record<IntakeKind, string> = { meal: 'my_meal_intake_code', inbody: 'my_inbody_intake_code' };

// 서버를 쓰지 못하는 예시 계정의 입력 화면. 같은 브라우저에서 열어야 예시 환자에게 저장됨
export const demoIntakeUrl = (kind: IntakeKind) => `/${kind}/?c=demo`;

// QR 번호. renew가 true면 새 번호로 바꾸고 이전 QR은 쓸 수 없게 됨
export async function getIntakeCode(kind: IntakeKind, renew = false): Promise<string> {
  if (!currentServer()) return 'demo';
  const { data, error } = await currentServer()!.rpc(CODE_FUNCTION[kind], { p_new: renew });
  if (error || typeof data !== 'string') throw new Error('서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  return data;
}

export async function getIntakeUrl(kind: IntakeKind, renew = false): Promise<string> {
  const code = await getIntakeCode(kind, renew);
  // demo=1이면 QR로 연 화면에 체험용이라는 안내가 나옴
  return `https://www.plainwhite.co.kr/${kind}/?c=${code}${isDemoAccount() ? '&demo=1' : ''}`;
}
