// 환자가 QR로 연 화면이 부르는 기능: 한의원 확인, 차트번호 확인, 식단 등록
// 서버 쪽: supabase/migrations/20261229060000_meal_to_chart.sql

import { findByChart, maskName } from '../lib/chartNumber';
import type { MealRecord, Patient } from '../lib/types';

export type IntakeMeal = Omit<MealRecord, 'id' | 'patientId'>;
export interface FoundPatient {
  ticket: string; // 이 환자의 차트에 넣을 수 있는 접수표
  name: string; // 일부를 가린 이름
}
export interface Intake {
  clinicName(): Promise<string | null>; // 없는 QR이면 null
  findPatient(chart: string): Promise<FoundPatient | null>;
  register(ticket: string, meals: IntakeMeal[]): Promise<void>;
}

export const intakeCode = new URLSearchParams(window.location.search).get('c');
export const createIntake = (code: string): Intake => (code === 'demo' ? demoIntake : serverIntake(code));

// ---------- 실제 한의원 ----------

const URL_BASE = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc`;

const ERROR_TEXT: Record<string, string> = {
  unknown_code: '지금은 쓰지 않는 QR입니다. 데스크에 말씀해 주세요.',
  too_many: '잠시 뒤 다시 해 주세요. 계속 안 되면 데스크에 말씀해 주세요.',
  expired: '시간이 오래 지났습니다. 처음부터 다시 해 주세요.',
};

async function call<T>(name: string, args: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${URL_BASE}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify(args),
    });
  } catch (error) {
    throw new Error('인터넷 연결을 확인해 주세요.', { cause: error });
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(ERROR_TEXT[body?.message] ?? '잘 되지 않았습니다. 다시 눌러 주세요.');
  return body as T;
}

const serverIntake = (code: string): Intake => ({
  clinicName: () => call('meal_intake_clinic', { p_code: code }),
  findPatient: (chart) => call('find_intake_patient', { p_code: code, p_chart: chart }),
  register: async (ticket, meals) => {
    await call('register_meals', { p_code: code, p_ticket: ticket, p_meals: meals });
  },
});

// ---------- 예시 한의원 ----------
// 예시 계정은 서버를 쓰지 않으므로, 이 브라우저에 있는 예시 환자에게 저장함 (src/lib/storage.ts와 같은 이름)

const demoPatients = () => JSON.parse(localStorage.getItem('dambaek_patients') ?? '[]') as Patient[];

const demoIntake: Intake = {
  clinicName: async () => {
    if (demoPatients().length === 0) {
      throw new Error('예시 계정으로 담백보감에 로그인한 브라우저에서 열어 주세요.');
    }
    return '단백한의원';
  },
  findPatient: async (chart) => {
    const patient = findByChart(demoPatients(), chart);
    return patient && { ticket: patient.id, name: maskName(patient.name) };
  },
  register: async (patientId, meals) => {
    const saved = JSON.parse(localStorage.getItem('dambaek_meals') ?? '[]') as MealRecord[];
    const registeredAt = new Date().toISOString();
    const added = meals.map((meal) => ({ ...meal, id: `M-${crypto.randomUUID()}`, patientId, registeredAt }));
    try {
      localStorage.setItem('dambaek_meals', JSON.stringify([...saved, ...added]));
    } catch (error) {
      throw new Error('이 브라우저에 저장할 공간이 부족합니다.', { cause: error });
    }
  },
};
