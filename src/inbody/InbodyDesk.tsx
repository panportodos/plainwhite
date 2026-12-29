// 데스크 직원용 화면: 인바디 종이 찍기 → 읽은 숫자 확인 → 저장 (대시보드에 바로 나타남)

import { useEffect, useRef, useState } from 'react';
import { Camera, Check, FileText, Images } from 'lucide-react';
import type { SheetReading } from '../../supabase/functions/inbody-photo/sheet';
import emblem from '../assets/emblem.svg';
import { BigButton } from '../meal/BigButton';
import { SheetReview } from './SheetReview';
import { readSheet } from '../lib/readSheet';
import { clinicName, deskCode, isTrial, saveSheet } from './desk';
import { drawSampleSheet } from './sampleSheet';

interface Sheet {
  key: string;
  photoUrl: string;
  reading: SheetReading;
}

export function InbodyDesk() {
  const [clinic, setClinic] = useState('');
  const [blocked, setBlocked] = useState('');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [savedName, setSavedName] = useState('');

  useEffect(() => {
    clinicName().then(setClinic, (e: Error) => setBlocked(e.message));
  }, []);

  const close = () => {
    if (sheet) URL.revokeObjectURL(sheet.photoUrl);
    setSheet(null);
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[640px] mx-auto px-4 sm:px-6 py-6">
        <header className="flex items-center gap-3">
          <img src={emblem} alt="" className="w-9 h-9" />
          <div className="flex flex-col">
            <span className="text-[10px] font-medium tracking-[0.18em] text-ink">PLAINWHITE</span>
            <span className="text-lg leading-6 font-bold tracking-tight text-ink">담백보감</span>
          </div>
          <span className="ml-auto text-sm text-muted">{clinic}</span>
        </header>
        {isTrial && (
          <p className="mt-6 border border-apricot rounded-lg px-4 py-3 text-base text-ink">
            체험용 화면입니다. 실제 환자의 종이는 올리지 마세요.
          </p>
        )}
        <main className="mt-8">
          {blocked ? (
            <p role="alert" className="text-lg font-bold text-pink">
              {blocked}
            </p>
          ) : !clinic ? (
            <p className="text-base text-ink">잠시만 기다려 주세요.</p>
          ) : sheet ? (
            <SheetReview
              key={sheet.key}
              reading={sheet.reading}
              photoUrl={sheet.photoUrl}
              onCancel={close}
              onSave={async (form) => {
                await saveSheet(form, sheet.key);
                setSavedName(form.name.trim());
                close();
              }}
            />
          ) : (
            <TakePhoto
              savedName={savedName}
              onRead={(next) => {
                setSavedName('');
                setSheet(next);
                window.scrollTo(0, 0);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function TakePhoto({ savedName, onRead }: { savedName: string; onRead: (sheet: Sheet) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);

  const pick = (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (file) void read(() => Promise.resolve(file));
  };
  const read = async (getFile: () => Promise<File>) => {
    setBusy(true);
    setError('');
    try {
      const file = await getFile();
      const reading = await readSheet(file, deskCode);
      onRead({ key: crypto.randomUUID(), photoUrl: URL.createObjectURL(file), reading });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {savedName && (
        <p role="status" className="flex items-center gap-2 border border-diet-good rounded-lg p-4 text-base font-bold text-diet-good">
          <Check size={20} className="shrink-0" /> {savedName} 님의 인바디를 대시보드에 올렸습니다.
        </p>
      )}
      <h1 className="text-2xl leading-snug text-ink">{savedName ? '다음 인바디 종이를 찍어 주세요' : '인바디 종이를 찍어 주세요'}</h1>
      <p className="text-base text-ink">종이 전체가 나오도록 밝은 곳에서 위에서 똑바로 찍어 주세요.</p>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pick(e.target)} />
      <input ref={albumRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target)} />
      <BigButton disabled={busy} onClick={() => cameraRef.current?.click()}>
        <Camera className="w-7 h-7 shrink-0" /> {busy ? '숫자를 읽는 중…' : '종이 찍기'}
      </BigButton>
      <BigButton plain disabled={busy} onClick={() => albumRef.current?.click()}>
        <Images className="w-7 h-7 shrink-0" /> 앨범에서 고르기
      </BigButton>
      {isTrial && (
        <BigButton plain disabled={busy} onClick={() => void read(() => drawSampleSheet())}>
          <FileText className="w-7 h-7 shrink-0" /> 예시 종이로 해 보기
        </BigButton>
      )}
      {busy && (
        <p role="status" className="text-base text-ink">
          화면을 끄지 말고 기다려 주세요.
        </p>
      )}
      {error && (
        <p role="alert" className="text-base font-bold text-pink">
          {error}
        </p>
      )}
      <p className="text-sm leading-relaxed text-muted">
        사진은 해외 AI 회사(Anthropic)로 보내 숫자를 읽습니다. 환자에게 알리고 동의를 받은 뒤 찍어 주세요. 사진은 담백보감에 저장하지 않습니다.
      </p>
    </div>
  );
}
