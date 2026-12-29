// 담백보감 전역 상수

import type { Constitution, ConstitutionHanja, Patient } from './types';

// 체질 ↔ 한자 ↔ 제품명 ↔ 테마색 매핑
export const CONSTITUTION_MAP = {
  태음인: {
    hanja: '地' as ConstitutionHanja,
    productName: '단백환 지',
    color: '#8C7443', // 대지색/녹갈
    description: '소화·대사 더딤, 고단백 저지방 권장',
  },
  소음인: {
    hanja: '水' as ConstitutionHanja,
    productName: '단백환 수',
    color: '#3E6C92', // 물색/청
    description: '소화 약함, 따뜻하고 소화 쉬운 단백',
  },
  소양인: {
    hanja: '火' as ConstitutionHanja,
    productName: '단백환 화',
    color: '#B0452C', // 불색/주황
    description: '열 많음, 담백·서늘한 성질 권장',
  },
  태양인: {
    hanja: '風' as ConstitutionHanja,
    productName: '단백환 풍',
    color: '#7C9A66', // 바람색/연녹
    description: '드묾, 담백·가벼운 단백 위주',
  },
} as const;

// 체질 입력란의 '선택 안함'. 아직 고르지 않은 상태(빈 값)와 구분함
export const NO_CONSTITUTION = '선택 안함';
export type ConstitutionChoice = Constitution | typeof NO_CONSTITUTION;

// 체질 입력란에서 고른 값 → 환자 정보에 저장할 값
export function constitutionFields(
  choice: ConstitutionChoice
): Pick<Patient, 'constitution' | 'constitutionSkipped' | 'productName'> {
  return choice === NO_CONSTITUTION
    ? { constitution: '', constitutionSkipped: true, productName: '' }
    : { constitution: choice, constitutionSkipped: false, productName: CONSTITUTION_MAP[choice].productName };
}

// 한자 → 체질 역매핑
export const HANJA_TO_CONSTITUTION: Record<ConstitutionHanja, Constitution> = {
  地: '태음인',
  水: '소음인',
  火: '소양인',
  風: '태양인',
};

// 식이 매트릭스 색상
export const DIET_COLORS = {
  animalProtein: '#BC5637', // 동물성 단백질 (주황)
  plantProtein: '#3E8E72', // 식물성 단백질 (녹청)
  carbs: '#D09A5E', // 탄수화물 (곡물색)
  fat: '#8A6A9A', // 지방 (보라)
} as const;

// 상태별 색상/스타일
export const STATUS_STYLES = {
  복용중: {
    bg: '#EFE6E1',
    text: '#4A2C1E',
    label: '복용중',
  },
  신규: {
    bg: '#2E1A12',
    text: '#FFFFFF',
    label: '신규',
  },
  중단: {
    bg: '#F5F1F0',
    text: '#766660',
    label: '중단',
  },
} as const;

// 단백질 표준값 (연령·성별 기준, kg)
// 간단한 예시값. 실제로는 더 세분화된 테이블 필요
export const PROTEIN_STANDARD = {
  남: {
    '20-39': 11.0,
    '40-59': 10.5,
    '60+': 10.0,
  },
  여: {
    '20-39': 8.5,
    '40-59': 8.0,
    '60+': 7.5,
  },
} as const;

// 인바디 기기 모델
export const INBODY_MODEL = 'InBody270';
