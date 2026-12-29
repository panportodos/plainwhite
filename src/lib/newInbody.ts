// 데스크에서 종이를 찍어 올렸지만 원장님이 아직 열어 보지 않은 인바디 검사

import type { InbodyRecord, Patient } from './types';

export interface NewInbody {
  record: InbodyRecord;
  patient: Patient;
  previous: InbodyRecord | null; // 바로 전 검사 (첫 검사면 null)
}

// records: 검사일이 오래된 순서. 방금 올린 것이 먼저 나옴
export function getNewInbody(records: InbodyRecord[], patients: Patient[]): NewInbody[] {
  const byId = new Map(patients.map((p) => [p.id, p]));
  const last = new Map<string, InbodyRecord>();
  const items: NewInbody[] = [];
  for (const record of records) {
    const patient = byId.get(record.patientId);
    if (patient && record.registeredAt && !record.seenAt) {
      items.push({ record, patient, previous: last.get(record.patientId) ?? null });
    }
    last.set(record.patientId, record);
  }
  return items.sort((a, b) => b.record.registeredAt!.localeCompare(a.record.registeredAt!));
}
