// [임시 기능] 화면 시험용 랜덤 인바디 기록
// 실제 측정값이 아니므로 isRandom 표시를 붙이고, 한 번에 지울 수 있게 함

import type { InbodyRecord, Patient } from './types';

const round1 = (n: number) => Math.round(n * 10) / 10;
// 기준값에서 ±percent% 안의 무작위 값
const vary = (base: number, percent: number) => base * (1 + ((Math.random() * 2 - 1) * percent) / 100);

// 환자의 최근 기록(없으면 환자 정보)에서 조금씩 다른 값으로 오늘 날짜 기록을 만듦
export function makeRandomInbodyRecord(patient: Patient, latest?: InbodyRecord): InbodyRecord {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  const weight = round1(vary(latest?.weight ?? patient.weight, 2));
  const bodyFat = round1(vary(latest?.bodyFat ?? patient.latestBia.bodyFat, 4));

  return {
    id: `RANDOM-${patient.id}`,
    patientId: patient.id,
    testedAt: `${now.getFullYear()}-${mm}-${dd}`,
    weight,
    skeletalMuscle: round1(vary(latest?.skeletalMuscle ?? patient.latestBia.skeletalMuscle, 3)),
    protein: round1(vary(latest?.protein ?? (patient.gender === '남' ? 10 : 7.5), 5)),
    bodyFat,
    bodyFatPercent: round1((bodyFat / weight) * 100),
    bmi: round1(weight / (patient.height / 100) ** 2),
    bmr: Math.round(vary(latest?.bmr ?? patient.latestBia.bmr, 2)),
    bodyWater: round1(vary(latest?.bodyWater ?? patient.latestBia.bodyWater, 2)),
    visceralFat: Math.max(1, Math.round(vary(latest?.visceralFat ?? patient.latestBia.visceralFat, 8))),
    score: Math.min(100, Math.round(vary(latest?.score ?? 70, 5))),
    isRandom: true,
  };
}
