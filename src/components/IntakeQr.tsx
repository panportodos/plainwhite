// 우리 한의원 식단 QR: 보기, 내려받기, 새로 만들기

import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { getIntakeUrl } from '../lib/mealInbox';

async function toQr(url: string) {
  const { default: QRCode } = await import('qrcode');
  return { url, image: await QRCode.toDataURL(url, { width: 1200, margin: 4, errorCorrectionLevel: 'M' }) };
}

export function IntakeQr() {
  const [qr, setQr] = useState<{ url: string; image: string } | null>(null);
  const [error, setError] = useState('');

  const load = (renew: boolean) =>
    getIntakeUrl(renew)
      .then(toQr)
      .then((next) => {
        setQr(next);
        setError('');
      })
      .catch((e: Error) => setError(e.message));

  useEffect(() => void load(false), []);

  const renew = () => {
    if (window.confirm('새 QR을 만들면 지금 붙여 둔 QR은 더 이상 쓸 수 없습니다. 새로 만들까요?')) void load(true);
  };

  return (
    <div className="bg-white rounded-card border border-border p-4 sm:p-6">
      <h2 className="text-lg text-ink">우리 한의원 식단 QR</h2>
      <p className="mt-1 text-sm text-muted">인쇄해서 대기실에 붙여 주세요. 이 QR로 보낸 식단만 여기에 나타납니다.</p>
      {error && <p className="mt-3 text-sm text-pink">{error}</p>}
      {qr && (
        <>
          <img src={qr.image} alt="우리 한의원 식단 QR" className="mt-3 w-48 h-48" />
          <a href={qr.url} target="_blank" rel="noreferrer" className="block text-xs text-muted underline break-all">
            {qr.url}
          </a>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={qr.image}
              download="식단-QR.png"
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
