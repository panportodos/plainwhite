// 체험용 예시 종이: 예시 환자의 가상 검사 결과를 오늘 날짜로 그림
// 김민서의 값을 기준으로 하고, 다른 예시 환자는 체중에 맞춰 늘리거나 줄임 (숫자끼리 서로 맞아야 함)

import { toLocalDate } from '../lib/mealTime';
import type { Patient } from '../lib/types';

type Person = Pick<Patient, 'name' | 'birthDate' | 'gender' | 'age' | 'height' | 'weight'>;
const MINSEO: Person = { name: '김민서', birthDate: '1981-03-14', gender: '남', age: 45, height: 175, weight: 77.4 };

const rows = (weight: number, height: number) => {
  const scaled = (value: number) => ((value * weight) / MINSEO.weight).toFixed(1);
  const [water, protein, minerals] = [scaled(42.6), scaled(11.5), scaled(4)];
  const fat = weight - Number(water) - Number(protein) - Number(minerals);
  return [
    ['체수분 (L)', water],
    ['단백질 (kg)', protein],
    ['무기질 (kg)', minerals],
    ['체지방량 (kg)', fat.toFixed(1)],
    ['체중 (kg)', weight.toFixed(1)],
    ['골격근량 (kg)', scaled(34.6)],
    ['BMI (kg/m²)', (weight / (height / 100) ** 2).toFixed(1)],
    ['체지방률 (%)', ((fat / weight) * 100).toFixed(1)],
    ['내장지방 레벨', '8'],
    ['기초대사량 (kcal)', String(Math.round(370 + 21.6 * (weight - fat)))],
    ['인바디 점수 (100점 만점)', '78'],
  ];
};

export async function drawSampleSheet(person: Person = MINSEO): Promise<File> {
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
  const { name, birthDate, gender, age, height, weight } = person;
  const birth = birthDate && `생년월일 ${birthDate.replaceAll('-', '.')}`;
  const facts = [`이름 ${name}`, birth, gender && `성별 ${gender}`, `나이 ${age}세`, `신장 ${height}cm`];
  write(facts.filter(Boolean).join('    '), 80, 265, 32);
  write(`검사일 ${toLocalDate(new Date()).replaceAll('-', '.')}`, 80, 315, 32);
  ctx.strokeStyle = '#999';
  rows(weight, height).forEach(([label, value], i) => {
    const y = 370 + i * 95;
    ctx.strokeRect(80, y, 1040, 95);
    write(label, 110, y + 60, 36);
    write(value, 800, y + 62, 42, 700);
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('예시 종이를 만들지 못했습니다.');
  return new File([blob], 'sample.jpg', { type: 'image/jpeg' });
}
