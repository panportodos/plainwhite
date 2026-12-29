// 환자가 QR로 보낸 식단을 원장 화면에서 실시간으로 받음
// 표와 접근 규칙: supabase/migrations/20261229050000_meal_intake.sql

import { useCallback, useEffect, useRef, useState } from 'react';
import { parseSubmission, type Submission } from './mealSubmission';
import { supabase } from './supabase';

const TABLE = 'meal_submissions';
const LIMIT = 200; // 화면에 보여줄 최근 식단 수
const CHECK_MS = 20_000; // 실시간 연결이 끊겨도 놓치지 않도록 다시 확인하는 간격

export type InboxStatus = 'connecting' | 'live' | 'offline';

export function useMealInbox() {
  const [items, setItems] = useState<Submission[] | null>(null);
  const [status, setStatus] = useState<InboxStatus>('connecting');
  const cache = useRef(new Map<string, Submission | null>()); // null: 내용이 잘못된 식단
  const running = useRef(false);
  const again = useRef(false);

  // 목록 번호만 먼저 받고, 처음 보는 식단만 내용을 받음 (사진이 커서)
  const sync = useCallback(async () => {
    if (!supabase) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        again.current = false;
        const list = await supabase.from(TABLE).select('id').order('created_at', { ascending: false }).limit(LIMIT);
        if (list.error) throw list.error;
        const ids = list.data.map((row) => String(row.id));
        const missing = ids.filter((id) => !cache.current.has(id));
        for (let i = 0; i < missing.length; i += 20) {
          const part = await supabase
            .from(TABLE)
            .select('id, visit_label, created_at, data')
            .in('id', missing.slice(i, i + 20));
          if (part.error) throw part.error;
          for (const row of part.data) cache.current.set(String(row.id), parseSubmission(row));
        }
        for (const id of [...cache.current.keys()]) if (!ids.includes(id)) cache.current.delete(id);
        setItems(ids.map((id) => cache.current.get(id)).filter((x): x is Submission => !!x));
      } while (again.current);
      setStatus((s) => (s === 'offline' ? 'connecting' : s));
    } catch {
      setStatus('offline');
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const server = supabase;
    let subscribed = false;
    const check = async () => {
      await sync();
      if (subscribed) setStatus((s) => (s === 'connecting' ? 'live' : s));
    };
    void check();
    const channel = server
      .channel('meal-inbox')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, () => void check())
      .subscribe((state) => {
        subscribed = state === 'SUBSCRIBED';
        if (subscribed) void check(); // 연결되는 사이에 온 식단까지 가져옴
        else setStatus('connecting');
      });
    const timer = window.setInterval(() => void check(), CHECK_MS);
    return () => {
      window.clearInterval(timer);
      void server.removeChannel(channel);
    };
  }, [sync]);

  const remove = useCallback(async (ids: string[]) => {
    const { error } = await supabase!.from(TABLE).delete().in('id', ids);
    if (error) throw new Error('지우지 못했습니다. 인터넷 연결을 확인해 주세요.');
    ids.forEach((id) => cache.current.delete(id));
    setItems((prev) => prev && prev.filter((x) => !ids.includes(x.id)));
  }, []);

  return { items, status, remove };
}

// 우리 한의원 QR 주소. renew가 true면 새 QR로 바꾸고 이전 QR은 쓸 수 없게 됨
export async function getIntakeUrl(renew = false): Promise<string> {
  const { data, error } = await supabase!.rpc('my_meal_intake_code', { p_new: renew });
  if (error || typeof data !== 'string') throw new Error('QR을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  return `https://www.plainwhite.co.kr/meal/?c=${data}`;
}
