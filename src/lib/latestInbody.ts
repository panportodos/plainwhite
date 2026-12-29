// 환자 정보의 '최신 검사' 요약(체중, BMI, 체성분, 단백질 변화, 검사일)을 인바디 기록에서 만듦
// 환자를 읽을 때마다 계산하므로, 다른 기기나 QR 화면에서 기록만 추가해도 바로 맞춰짐

import type { InbodyRecord, Patient } from './types';

// records: 이 환자의 기록 (검사일이 오래된 순서)
export function withLatestInbody(patient: Patient, records: InbodyRecord[]): Patient {
  const latest = records.at(-1);
  if (!latest) return patient;
  const previous = records.at(-2);
  return {
    ...patient,
    weight: latest.weight,
    bmi: latest.bmi,
    latestBia: {
      skeletalMuscle: latest.skeletalMuscle,
      bodyFat: latest.bodyFat,
      bodyFatPercent: latest.bodyFatPercent,
      bmr: latest.bmr,
      bodyWater: latest.bodyWater,
      visceralFat: latest.visceralFat,
    },
    proteinChange: previous ? Math.round((latest.protein - previous.protein) * 10) / 10 : 0,
    lastTestDate: latest.testedAt,
  };
}
