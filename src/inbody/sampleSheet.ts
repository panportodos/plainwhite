// 체험용 예시 종이: 예시 환자 김민서의 가상 검사 결과를 오늘 날짜로 그림
// 숫자끼리 맞도록 정한 값이므로 (체중 = 체수분 + 단백질 + 무기질 + 체지방) 하나만 바꾸지 말 것

import { toLocalDate } from '../lib/mealTime';

const ROWS = [
  ['체수분 (L)', '42.6'],
  ['단백질 (kg)', '11.5'],
  ['무기질 (kg)', '4.0'],
  ['체지방량 (kg)', '19.3'],
  ['체중 (kg)', '77.4'],
  ['골격근량 (kg)', '34.6'],
  ['BMI (kg/m²)', '25.3'],
  ['체지방률 (%)', '24.9'],
  ['내장지방 레벨', '8'],
  ['기초대사량 (kcal)', '1625'],
  ['인바디 점수 (100점 만점)', '78'],
];

export async function drawSampleSheet(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('예시 종이를 만들지 못했습니다.');
  const write = (text: string, x: number, y: number, size: number, weight = 400) => {
    ctx.font = `${weight} ${size}px 'Pretendard Variable', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;
    ctx.fillText(text, x, y);
  };
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#222';
  write('체성분 검사 결과지', 80, 130, 56, 700);
  write('체험용 예시 (가상의 환자)', 80, 185, 30);
  write('이름 김민서    생년월일 1981.03.14    성별 남    나이 45세    신장 175cm', 80, 265, 32);
  write(`검사일 ${toLocalDate(new Date()).replaceAll('-', '.')}`, 80, 315, 32);
  ctx.strokeStyle = '#999';
  ROWS.forEach(([label, value], i) => {
    const y = 370 + i * 95;
    ctx.strokeRect(80, y, 1040, 95);
    write(label, 110, y + 60, 36);
    write(value, 800, y + 62, 42, 700);
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('예시 종이를 만들지 못했습니다.');
  return new File([blob], 'sample.jpg', { type: 'image/jpeg' });
}
