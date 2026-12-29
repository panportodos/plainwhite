// 환자가 QR로 연 화면이 부르는 기능: 한의원 확인, 식단 등록
// 서버 쪽: supabase/migrations/20261229070000_meal_intake.sql

import { createQrPatient, findPerson, type Person } from '../lib/qrPatient';
import { toLocalDate } from '../lib/mealTime';
import type { MealRecord, Patient } from '../lib/types';

// key: 다시 보내도 두 번 저장되지 않도록 식단마다 정한 번호
export type IntakeMeal = Omit<MealRecord, 'id' | 'patientId'> & { key: string };
export interface Intake {
  clinicName(): Promise<string | null>; // 없는 QR이면 null
  register(person: Person, meals: IntakeMeal[]): Promise<void>;
}

export const intakeCode = new URLSearchParams(window.location.search).get('c');
// 예시 계정에서 만든 체험용 QR인지
export const isTrialQr = new URLSearchParams(window.location.search).has('demo') || intakeCode === 'demo';
export const createIntake = (code: string): Intake => (code === 'demo' ? demoIntake : serverIntake(code));

// ---------- 실제 한의원 ----------

const URL_BASE = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc`;

const ERROR_TEXT: Record<string, string> = {
  unknown_code: '지금은 쓰지 않는 QR입니다. 데스크에 말씀해 주세요.',
  too_many: '잠시 뒤 다시 해 주세요. 계속 안 되면 데스크에 말씀해 주세요.',
  too_young: '만 14세 미만은 데스크에 말씀해 주세요.',
  bad_person: '이름, 생년월일, 키, 몸무게를 다시 확인해 주세요.',
};

export async function call<T>(name: string, args: object, errorText = ERROR_TEXT): Promise<T> {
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
  if (!response.ok) throw new Error(errorText[body?.message] ?? '잘 되지 않았습니다. 다시 눌러 주세요.');
  return body as T;
}

const serverIntake = (code: string): Intake => ({
  clinicName: () => call('meal_intake_clinic', { p_code: code }),
  register: async (person, meals) => {
    await call('register_meals', { p_code: code, p_person: person, p_meals: meals });
  },
});

// ---------- 예시 한의원 ----------
// 예시 계정이 서버에 연결하지 못했을 때 쓰는 화면. 이 브라우저에 있는 예시 환자에게 저장함 (src/lib/storage.ts와 같은 이름)

export const demoPatients = () => JSON.parse(localStorage.getItem('dambaek_patients') ?? '[]') as Patient[];

const demoIntake: Intake = {
  clinicName: async () => {
    if (demoPatients().length === 0) {
      throw new Error('예시 계정으로 담백보감에 로그인한 브라우저에서 열어 주세요.');
    }
    return '단백한의원';
  },
  register: async (person, meals) => {
    const patients = demoPatients();
    const patient = findPerson(patients, person) ?? createQrPatient(person, toLocalDate(new Date()));
    const saved = JSON.parse(localStorage.getItem('dambaek_meals') ?? '[]') as MealRecord[];
    const common = {
      patientId: patient.id,
      registeredAt: new Date().toISOString(),
      reported: { height: person.height, weight: person.weight },
    };
    const added = meals.map(({ key, ...meal }) => ({ ...meal, ...common, id: `M-${key}` }));
    try {
      if (!patients.includes(patient)) localStorage.setItem('dambaek_patients', JSON.stringify([...patients, patient]));
      localStorage.setItem('dambaek_meals', JSON.stringify([...saved, ...added]));
    } catch (error) {
      throw new Error('이 브라우저에 저장할 공간이 부족합니다.', { cause: error });
    }
  },
};
