// 우리 한의원 QR(환자용 식단, 데스크용 인바디): 보기, 내려받기, 새로 만들기

import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { isDemoAccount } from '../lib/auth';
import { currentServer } from '../lib/clinicStorage';
import { demoIntakeUrl, getIntakeUrl, type IntakeKind } from '../lib/mealIntake';

async function toQr(url: string) {
  const { default: QRCode } = await import('qrcode');
  return { url, image: await QRCode.toDataURL(url, { width: 1200, margin: 4, errorCorrectionLevel: 'M' }) };
}

const TEXT: Record<IntakeKind, { title: string; guide: string; trial: string; screen: string; file: string }> = {
  meal: {
    title: '식단 분석 QR (환자용)',
    guide: '인쇄해서 안내문이나 데스크에 붙여 주세요. 환자가 식단을 등록하면 환자 기록에 저장되고 대시보드에 바로 나타납니다.',
    trial:
      '체험용 QR입니다. 휴대폰으로 찍어 가상의 이름으로 시험해 보세요. 입력한 내용은 지금 이 브라우저의 예시 계정에만 나타나고, 30일 동안 쓰지 않으면 지워집니다. 실제 환자에게는 회원가입한 한의원 계정의 QR을 써 주세요.',
    screen: '환자 입력 화면',
    file: '식단-QR.png',
  },
  inbody: {
    title: '인바디 종이 QR (데스크 직원용)',
    guide:
      '직원이 휴대폰으로 QR을 열고 인바디 종이를 찍으면 대시보드에 바로 나타납니다. 환자에게 보이지 않는 데스크 안쪽에 붙여 주세요.',
    trial:
      '체험용 QR입니다. 휴대폰으로 찍고 "예시 종이로 해 보기"를 누르면 종이 없이도 시험할 수 있습니다. 올린 검사는 지금 이 브라우저의 예시 계정에만 나타나고, 30일 동안 쓰지 않으면 지워집니다. 실제 환자에게는 회원가입한 한의원 계정의 QR을 써 주세요.',
    screen: '인바디 촬영 화면',
    file: '인바디-QR.png',
  },
};

export function IntakeQr({ kind }: { kind: IntakeKind }) {
  const text = TEXT[kind];
  const [qr, setQr] = useState<{ url: string; image: string } | null>(null);
  const [error, setError] = useState('');

  const renewQr = () =>
    getIntakeUrl(kind, true)
      .then(toQr)
      .then((next) => {
        setQr(next);
        setError('');
      })
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    if (!currentServer()) return;
    getIntakeUrl(kind)
      .then(toQr)
      .then(setQr)
      .catch((e: Error) => setError(e.message));
  }, [kind]);

  const renew = () => {
    if (window.confirm('새 QR을 만들면 지금 붙여 둔 QR은 더 이상 쓸 수 없습니다. 새로 만들까요?')) void renewQr();
  };

  return (
    <div className="bg-white rounded-card border border-border p-4 sm:p-6">
      <h2 className="text-lg text-ink">{text.title}</h2>
      {!isDemoAccount() && <p className="mt-1 text-sm text-muted">{text.guide}</p>}
      {isDemoAccount() && currentServer() && <p className="mt-3 text-sm text-ink">{text.trial}</p>}
      {!currentServer() && (
        <p className="mt-3 text-sm text-ink">
          지금은 예시 계정을 서버에 연결하지 못해 QR을 만들 수 없습니다. 대신{' '}
          <a href={demoIntakeUrl(kind)} target="_blank" rel="noreferrer" className="underline">
            {text.screen}
          </a>
          을 새 탭으로 열어 보세요.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-pink">{error}</p>}
      {qr && (
        <>
          <img src={qr.image} alt={text.title} className="mt-3 w-48 h-48" />
          <a href={qr.url} target="_blank" rel="noreferrer" className="block text-xs text-muted underline break-all">
            {qr.url}
          </a>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={qr.image}
              download={text.file}
              className="flex items-center gap-2 px-4 py-2 bg-navy text-white rounded-lg text-sm"
            >
              <Download size={16} /> QR 내려받기
            </a>
            <button onClick={renew} className="flex items-center gap-2 px-4 py-2 border border-border rounded-lg text-sm text-ink">
              <RefreshCw size={16} /> 새 QR로 바꾸기
            </button>
          </div>
        </>
      )}
    </div>
  );
}
