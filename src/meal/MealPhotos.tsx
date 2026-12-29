// 어르신용 사진 넣기: 사진을 고르고 "식단 분석하기"를 누르면 분석과 저장을 한 번에 함

import { useEffect, useRef, useState } from 'react';
import { Camera, Images } from 'lucide-react';
import { BigButton } from './BigButton';
import { analyzeTrialPhoto } from './trialAnalysis';
import type { IntakeMeal } from './intake';
import { makeThumbnail } from '../lib/mealPhotoAnalysis';
import { guessMealType, mealDateTime, MEAL_TYPES, toLocalDate, type MealType } from '../lib/mealTime';

const MAX_PHOTOS = 12; // 한 번에 넣을 수 있는 사진
const PHOTO_SIDE = 400; // 차트에 남길 사진의 긴 변 (픽셀)

interface Photo {
  id: string;
  file: File;
  previewUrl: string;
  date: string;
  mealType: MealType;
  people: number;
  meal?: IntakeMeal; // 분석을 마친 결과. 저장에 실패해도 다시 분석하지 않음
  error?: string;
}

const DAY_MS = 86_400_000;
const DAY_NAMES = ['오늘', '어제', '그제'];

function dateOptions(chosen: string): { value: string; label: string }[] {
  const options = Array.from({ length: 7 }, (_, i) => {
    const value = toLocalDate(new Date(Date.now() - i * DAY_MS));
    const day = `${Number(value.slice(5, 7))}월 ${Number(value.slice(8))}일`;
    return { value, label: DAY_NAMES[i] ? `${DAY_NAMES[i]} (${Number(value.slice(8))}일)` : day };
  });
  if (!options.some((o) => o.value === chosen)) {
    options.push({ value: chosen, label: `${Number(chosen.slice(5, 7))}월 ${Number(chosen.slice(8))}일` });
  }
  return options;
}

export function MealPhotos({ register, onDone }: {
  register: (meals: IntakeMeal[]) => Promise<void>;
  onDone: (meals: IntakeMeal[]) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);

  // 화면을 떠날 때 미리보기 정리
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl)), []);

  const update = (id: string, patch: Partial<Photo>) =>
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const remove = (photo: Photo) => {
    URL.revokeObjectURL(photo.previewUrl);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
  };

  const add = (files: FileList | null) => {
    const images = [...(files ?? [])].filter((f) => f.type.startsWith('image/'));
    const room = MAX_PHOTOS - photos.length;
    setError(images.length > room ? `사진은 한 번에 ${MAX_PHOTOS}장까지 넣을 수 있습니다.` : '');
    const added = images.slice(0, room).map((file): Photo => {
      const taken = new Date(file.lastModified || Date.now());
      return {
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        date: toLocalDate(taken),
        mealType: guessMealType(taken),
        people: 1,
      };
    });
    setPhotos((prev) => [...prev, ...added]);
  };

  const analyze = async (photo: Photo): Promise<Photo> => {
    if (photo.meal) return photo;
    try {
      const analysis = await analyzeTrialPhoto(photo.file, photo.people);
      if (!analysis.isFood) return { ...photo, error: '음식이 보이지 않습니다. 이 사진을 빼 주세요.' };
      const meal: IntakeMeal = {
        key: photo.id,
        recordedAt: mealDateTime(photo.date, photo.mealType),
        mealType: photo.mealType,
        foodName: analysis.mealName,
        imageUrl: await makeThumbnail(photo.file, PHOTO_SIDE),
        nutrition: analysis.nutrition,
        micros: analysis.micros,
        source: 'ai-photo',
        aiFoods: analysis.foods,
        people: photo.people,
      };
      return { ...photo, meal, error: undefined };
    } catch (e) {
      return { ...photo, error: e instanceof Error ? e.message : String(e) };
    }
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    // 세 장씩 동시에 분석
    const results: Photo[] = [];
    for (let i = 0; i < photos.length; i += 3) results.push(...(await Promise.all(photos.slice(i, i + 3).map(analyze))));
    setPhotos(results);
    if (results.every((p) => p.meal)) {
      try {
        const meals = results.map((p) => ({
          ...p.meal!,
          mealType: p.mealType,
          recordedAt: mealDateTime(p.date, p.mealType),
        }));
        await register(meals);
        onDone(meals);
        return;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    } else {
      setError('분석하지 못한 사진이 있습니다. 위에서 확인해 주세요.');
    }
    setBusy(false);
  };

  const select = 'big-field mt-2 block w-full h-16 px-3 border-2 rounded-lg text-ink';
  return (
    <div className="space-y-6">
      <h1 className="text-3xl leading-snug font-bold text-ink">식사 사진을 넣어 주세요</h1>

      {photos.map((photo, i) => (
        <section key={photo.id} aria-label={`사진 ${i + 1}`} className="space-y-4 border-2 border-border rounded-lg p-4">
          <img src={photo.previewUrl} alt={`넣은 사진 ${i + 1}`} className="w-full max-h-72 object-cover rounded-lg" />
          {photo.error && (
            <p role="alert" className="text-xl font-bold text-pink">
              {photo.error}
            </p>
          )}
          <fieldset disabled={busy} className="space-y-4">
            <legend className="sr-only">언제 드신 식사인가요</legend>
            <label className="block text-xl font-bold text-ink">
              드신 날
              <select value={photo.date} onChange={(e) => update(photo.id, { date: e.target.value })} className={select}>
                {dateOptions(photo.date).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              {MEAL_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={photo.mealType === type}
                  onClick={() => update(photo.id, { mealType: type })}
                  className={`min-h-16 rounded-lg border-2 border-ink text-2xl font-bold ${
                    photo.mealType === type ? 'bg-navy text-white' : 'bg-white text-ink'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
            <label className="block text-xl font-bold text-ink">
              함께 드신 사람
              <select
                value={photo.people}
                onChange={(e) => update(photo.id, { people: Number(e.target.value), meal: undefined })}
                className={select}
              >
                <option value={1}>혼자</option>
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    나까지 {n}명
                  </option>
                ))}
              </select>
            </label>
            <BigButton plain onClick={() => remove(photo)}>
              이 사진 빼기
            </BigButton>
          </fieldset>
        </section>
      ))}

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      <input ref={albumRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      <BigButton plain={photos.length > 0} disabled={busy} onClick={() => cameraRef.current?.click()}>
        <Camera className="w-8 h-8 shrink-0" /> 사진 찍기
      </BigButton>
      <BigButton plain disabled={busy} onClick={() => albumRef.current?.click()}>
        <Images className="w-8 h-8 shrink-0" /> 앨범에서 고르기
      </BigButton>

      {error && (
        <p role="alert" className="text-xl font-bold text-pink">
          {error}
        </p>
      )}
      {photos.length > 0 && (
        <BigButton disabled={busy} onClick={() => void submit()}>
          {busy ? '분석하는 중…' : '식단 분석하기'}
        </BigButton>
      )}
      {busy && (
        <p role="status" className="text-xl text-ink">
          화면을 끄지 말고 기다려 주세요.
        </p>
      )}
    </div>
  );
}
