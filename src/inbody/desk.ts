// 인바디 QR 화면이 부르는 기능: 한의원 확인, 종이 읽기, 저장
// 서버 쪽: supabase/migrations/20261229100000_inbody_intake.sql, supabase/functions/inbody-photo

import type { SheetReading } from '../../supabase/functions/inbody-photo/sheet';
import { dashed, FIELDS, type FieldKey, type SheetForm } from '../lib/inbodySheet';
import { prepareSheet } from '../lib/mealPhotoAnalysis';
import { toLocalDate } from '../lib/mealTime';
import { createQrPatient, findPerson } from '../lib/qrPatient';
import type { InbodyRecord } from '../lib/types';
import { call, demoPatients, isTrialQr } from '../meal/intake';

export const deskCode = new URLSearchParams(window.location.search).get('c') ?? '';
const isDemo = deskCode === 'demo'; // 서버 없이 이 브라우저에만 저장하는 예시 화면
export const isTrial = isTrialQr;

const ERROR_TEXT: Record<string, string> = {
  unknown_code: '지금은 쓰지 않는 QR입니다. 담백보감 설정에서 새 QR을 확인해 주세요.',
  too_many: '짧은 시간에 너무 많이 올렸습니다. 잠시 뒤 다시 해 주세요.',
  bad_person: '이름, 생년월일, 키를 다시 확인해 주세요.',
  bad_test: '검사일과 숫자를 다시 확인해 주세요.',
};

export async function clinicName(): Promise<string> {
  if (isDemo) {
    if (demoPatients().length === 0) throw new Error('예시 계정으로 담백보감에 로그인한 브라우저에서 열어 주세요.');
    return '단백한의원';
  }
  const name = deskCode && (await call<string | null>('inbody_intake_clinic', { p_code: deskCode }, ERROR_TEXT));
  if (!name) throw new Error(ERROR_TEXT.unknown_code);
  return name;
}

export async function readSheet(file: File): Promise<SheetReading> {
  const image = await prepareSheet(file);
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/inbody-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ image, code: deskCode }),
    });
  } catch (error) {
    throw new Error('인터넷 연결을 확인해 주세요.', { cause: error });
  }
  const body = (await response.json().catch(() => null)) as { reading?: SheetReading; error?: string } | null;
  if (!response.ok || !body?.reading) throw new Error(body?.error ?? '종이를 읽지 못했습니다. 다시 찍어 주세요.');
  if (!body.reading.isSheet) throw new Error('인바디 종이가 보이지 않습니다. 종이 전체가 나오게 다시 찍어 주세요.');
  return body.reading;
}

// key: 인터넷이 끊겨 다시 눌러도 두 번 저장되지 않도록 종이마다 정한 번호
export async function saveSheet(form: SheetForm, key: string): Promise<void> {
  const person = { name: form.name.trim(), birthDate: dashed(form.birthDate), height: Number(form.height) };
  const values = Object.fromEntries(FIELDS.map((f) => [f.key, Number(form.values[f.key])])) as Record<FieldKey, number>;
  const test = { testedAt: form.testedAt, ...values };
  if (!isDemo) {
    await call('register_inbody', { p_code: deskCode, p_person: { ...person, gender: form.gender }, p_test: { key, ...test } }, ERROR_TEXT);
    return;
  }

  // 예시 계정은 서버를 쓰지 않으므로 이 브라우저에 저장 (src/lib/storage.ts와 같은 이름)
  const patients = demoPatients();
  const who = { ...person, weight: values.weight };
  const found = findPerson(patients, who);
  const patient = found ?? { ...createQrPatient(who, toLocalDate(new Date())), gender: form.gender };
  const records = JSON.parse(localStorage.getItem('dambaek_inbody') ?? '[]') as InbodyRecord[];
  const same = (r: InbodyRecord) =>
    r.patientId === patient.id && r.testedAt === test.testedAt && FIELDS.every((f) => r[f.key] === values[f.key]);
  if (!found) localStorage.setItem('dambaek_patients', JSON.stringify([...patients, patient]));
  if (records.some(same)) return;
  const record: InbodyRecord = { id: `IB-${key}`, patientId: patient.id, registeredAt: new Date().toISOString(), ...test };
  localStorage.setItem('dambaek_inbody', JSON.stringify([...records, record]));
}
