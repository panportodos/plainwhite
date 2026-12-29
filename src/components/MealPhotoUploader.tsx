// 식단 사진을 넣으면 → AI가 자동으로 영양소 추정 → 확인·수정 후 저장

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, Loader2, Sparkles, Trash2, X, AlertCircle, Check } from 'lucide-react';
import {
  analyzeMealPhoto,
  calcProteinAverages,
  getApiKey,
  makeThumbnail,
  type MealAnalysis,
} from '../lib/mealPhotoAnalysis';
import type { MealRecord } from '../lib/types';
import { FoodList } from './FoodList';
import { MicroList } from './MicroList';

type MealType = MealRecord['mealType'];
const MEAL_TYPES: MealType[] = ['아침', '점심', '저녁', '간식'];
const PEOPLE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8]; // 함께 먹은 총 인원 (환자 포함)
const MAX_PARALLEL = 3; // 동시에 분석할 최대 사진 수
const MEAL_HOUR: Record<MealType, string> = { 아침: '08', 점심: '12', 저녁: '18', 간식: '15' };

interface PhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  date: string; // YYYY-MM-DD
  mealType: MealType;
  people: number; // 함께 먹은 총 인원 (환자 포함)
  status: 'idle' | 'pending' | 'analyzing' | 'done' | 'error';
  analysis?: MealAnalysis;
  protein: number; // 원장님이 수정할 수 있는 최종 단백질 값
  error?: string;
}

// 브라우저 기준 날짜 (YYYY-MM-DD)
function toLocalDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// 사진 파일의 시각으로 끼니를 짐작 (나중에 직접 바꿀 수 있음)
function guessMealType(d: Date): MealType {
  const h = d.getHours();
  if (h >= 5 && h < 10) return '아침';
  if (h >= 11 && h < 15) return '점심';
  if (h >= 17 && h < 21) return '저녁';
  return '간식';
}

// AI가 적은 참고 사항을 한 줄씩 나눔 (줄 앞의 기호는 뺌)
function noteLines(note: string): string[] {
  return note
    .split('\n')
    .map((line) => line.replace(/^\s*[-•·*]\s*/, '').trim())
    .filter(Boolean);
}

export function MealPhotoUploader({
  patientId = '',
  onSave,
  onClose,
  analyzePhoto,
  startOnClick = false,
  saveLabel = '기록 저장',
  savingLabel = '저장 중…',
  photoSide,
}: {
  patientId?: string;
  // false를 돌려주면 저장하지 못한 것으로 보고 사진을 그대로 둠
  onSave?: (records: MealRecord[]) => void | Promise<boolean>; // 없으면 저장 버튼을 보이지 않음 (체험 화면)
  onClose?: () => void;
  analyzePhoto?: typeof analyzeMealPhoto; // 없으면 이 브라우저에 저장된 키로 분석
  saveLabel?: string;
  savingLabel?: string;
  photoSide?: number; // 기록에 넣을 사진의 긴 변 (픽셀)
  startOnClick?: boolean; // true면 사진을 넣어도 기다렸다가 버튼을 눌러야 분석
}) {
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [activeWorkers, setActiveWorkers] = useState(0);
  const [saving, setSaving] = useState(false);
  const [skipped, setSkipped] = useState(0); // 이미 넣은 사진이라 건너뛴 수
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasKey = !!analyzePhoto || !!getApiKey();
  const analyzeFn = analyzePhoto ?? analyzeMealPhoto;

  // 분석 순서를 기다리는 사진들과, 지금 일하고 있는 작업 수
  const queueRef = useRef<PhotoItem[]>([]);
  const workersRef = useRef(0);
  const running = activeWorkers > 0;

  // 화면을 떠날 때 미리보기 URL 정리
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(
    () => () => {
      queueRef.current = []; // 화면을 닫으면 아직 보내지 않은 사진은 분석하지 않음
      itemsRef.current.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    },
    [],
  );

  const updateItem = (id: string, patch: Partial<PhotoItem>) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  // 대기 줄에서 사진을 하나씩 꺼내 분석 (줄이 빌 때까지)
  const runWorker = async () => {
    workersRef.current += 1;
    setActiveWorkers(workersRef.current);
    let it: PhotoItem | undefined;
    while ((it = queueRef.current.shift())) {
      const { id, file, people } = it;
      updateItem(id, { status: 'analyzing', error: undefined });
      try {
        const analysis = await analyzeFn(file, people);
        updateItem(id, { status: 'done', analysis, protein: analysis.nutrition.protein });
      } catch (e) {
        updateItem(id, { status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    }
    workersRef.current -= 1;
    setActiveWorkers(workersRef.current);
  };

  // 사진을 대기 줄에 넣고, 최대 MAX_PARALLEL장까지 동시에 분석
  const analyze = (targets: PhotoItem[]) => {
    queueRef.current.push(...targets);
    const needed = Math.min(MAX_PARALLEL - workersRef.current, queueRef.current.length);
    for (let i = 0; i < needed; i++) void runWorker();
  };

  // 인원을 바꾸면 1인분 양이 달라지므로, 이미 분석한 사진은 새 인원으로 다시 분석
  const changePeople = (it: PhotoItem, people: number) => {
    queueRef.current = queueRef.current.map((q) => (q.id === it.id ? { ...q, people } : q));
    if (it.status === 'done' && it.analysis?.isFood && hasKey) {
      updateItem(it.id, { people, status: startOnClick ? 'idle' : 'pending' });
      if (!startOnClick) analyze([{ ...it, people }]);
    } else {
      updateItem(it.id, { people });
    }
  };

  // 아직 분석하지 않은 사진과 실패한 사진을 분석 (버튼을 눌러 시작하는 화면)
  const startAnalysis = () => {
    const targets = items.filter((it) => it.status === 'idle' || it.status === 'error');
    targets.forEach((it) => updateItem(it.id, { status: 'pending', error: undefined }));
    analyze(targets);
  };

  const retryFailed = () => {
    const failed = items.filter((it) => it.status === 'error');
    failed.forEach((it) => updateItem(it.id, { status: 'pending', error: undefined }));
    analyze(failed);
  };

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    // 같은 사진을 두 번 분석하면 비용과 단백질이 두 번 계산되므로 건너뜀
    const fileKey = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
    const seen = new Set(items.map((it) => fileKey(it.file)));
    const images = Array.from(files).filter((f) => f.type.startsWith('image/'));
    const fresh = images.filter((f) => !seen.has(fileKey(f)));
    setSkipped(images.length - fresh.length);
    const added: PhotoItem[] = fresh.map((file) => {
        const taken = new Date(file.lastModified || Date.now());
        return {
          id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          date: toLocalDate(taken),
          mealType: guessMealType(taken),
          people: 1,
          status: startOnClick ? 'idle' : 'pending',
          protein: 0,
        };
      });
    setItems((prev) => [...prev, ...added]);
    if (hasKey && !startOnClick) analyze(added); // 사진을 넣는 즉시 자동 분석
  };

  const removeItem = (id: string) => {
    queueRef.current = queueRef.current.filter((it) => it.id !== id);
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((it) => it.id !== id);
    });
  };

  const errorCount = items.filter((it) => it.status === 'error').length;
  const readyCount = items.filter((it) => it.status === 'idle').length + errorCount;
  const waitingCount = items.filter((it) => it.status === 'pending' || it.status === 'analyzing').length;
  const doneItems = items.filter((it) => it.status === 'done' && it.analysis?.isFood);

  // 업로드한 사진들 기준 평균 (원장님이 수정한 단백질 값 반영)
  const batchAverages = calcProteinAverages(
    doneItems.map((it) => ({
      id: it.id,
      patientId,
      recordedAt: it.date,
      mealType: it.mealType,
      foodName: '',
      nutrition: { protein: it.protein, carbs: 0, fat: 0, calories: 0 },
    })),
  );

  const saveAll = async () => {
    if (!onSave) return;
    setSaving(true);
    const records: MealRecord[] = [];
    for (const it of doneItems) {
      const a = it.analysis!;
      records.push({
        id: `M-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        patientId,
        recordedAt: `${it.date}T${MEAL_HOUR[it.mealType]}:00:00`,
        mealType: it.mealType,
        foodName: a.mealName,
        imageUrl: await makeThumbnail(it.file, photoSide),
        nutrition: { ...a.nutrition, protein: it.protein },
        micros: a.micros,
        source: 'ai-photo',
        aiFoods: a.foods,
        people: it.people,
      });
    }
    const saved = await onSave(records);
    setSaving(false);
    if (saved === false) return;
    // 저장한 사진만 목록에서 빼고, 아직 분석하지 않은 사진은 남겨 둠
    const savedIds = new Set(doneItems.map((it) => it.id));
    doneItems.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    setItems((prev) => prev.filter((it) => !savedIds.has(it.id)));
  };

  return (
    <div className="bg-white rounded-lg border border-apricot p-4 sm:p-6">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-lg font-bold text-ink flex items-center gap-2">
          <Sparkles size={18} className="text-apricot" />
          사진으로 식단 기록
        </h2>
        {onClose && (
          <button onClick={onClose} className="text-muted hover:text-ink" aria-label="닫기">
            <X size={18} />
          </button>
        )}
      </div>
      <p className="text-xs text-muted mb-4">
        {startOnClick
          ? '사진을 넣고 버튼을 누르면 AI가 음식과 양을 보고 영양소를 추정합니다.'
          : '사진을 넣으면 AI가 바로 음식과 양을 보고 영양소를 추정합니다.'}{' '}
        {onSave ? '결과는 저장 전에 고칠 수 있습니다.' : '단백질 값은 직접 고칠 수 있습니다.'}
        <br />
        사진은 {startOnClick ? '분석 버튼을 누르면' : '넣는 즉시'} Anthropic(Claude) 서버로 전송되니, 얼굴이나 이름이 보이지 않는 사진만 넣어 주세요.
      </p>

      {!hasKey && (
        <div className="flex items-start gap-2 bg-pink/10 border border-pink/30 rounded-lg p-3 mb-4 text-sm text-ink">
          <AlertCircle size={16} className="text-pink mt-0.5 shrink-0" />
          <span>
            AI 분석을 쓰려면 Claude API 키가 필요합니다.{' '}
            <Link to="/settings?tab=ai" className="text-navy font-medium underline">
              설정 &gt; AI 분석
            </Link>
            에서 입력해 주세요.
          </span>
        </div>
      )}

      {/* 사진 선택 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles(e.dataTransfer.files);
        }}
        className="w-full border-2 border-dashed border-border rounded-lg py-6 text-muted hover:border-apricot hover:text-apricot transition-colors flex flex-col items-center gap-2"
      >
        <ImagePlus size={28} />
        <span className="text-sm">사진 선택 (여러 장 가능) 또는 여기로 끌어다 놓기</span>
      </button>

      {skipped > 0 && (
        <p className="text-xs text-muted mt-2">이미 넣은 사진 {skipped}장은 건너뛰었습니다.</p>
      )}

      {/* 사진 목록 */}
      {items.length > 0 && (
        <div className="mt-4 space-y-3">
          {items.map((it) => (
            <div key={it.id} className="flex gap-3 border border-border rounded-lg p-3">
              <img src={it.previewUrl} alt="" className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-md shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <div className="flex flex-1 min-w-0 items-center gap-1.5 flex-wrap">
                    <input
                      type="date"
                      value={it.date}
                      onChange={(e) => updateItem(it.id, { date: e.target.value })}
                      className="px-2 py-1 border border-border rounded text-xs"
                    />
                    <select
                      value={it.mealType}
                      onChange={(e) => updateItem(it.id, { mealType: e.target.value as MealType })}
                      className="px-2 py-1 border border-border rounded text-xs"
                    >
                      {MEAL_TYPES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    <select
                      value={it.people}
                      onChange={(e) => changePeople(it, Number(e.target.value))}
                      disabled={it.status === 'analyzing' || saving}
                      aria-label="함께 먹은 인원 (환자 포함)"
                      title="환자를 포함한 총 인원입니다. 바꾸면 1인분 기준으로 다시 분석합니다."
                      className="px-2 py-1 border border-border rounded text-xs disabled:opacity-50"
                    >
                      {PEOPLE_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n}명 식사
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={() => removeItem(it.id)}
                    disabled={it.status === 'analyzing'}
                    className="mt-1.5 shrink-0 text-muted hover:text-pink disabled:opacity-30"
                    aria-label="사진 빼기"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {it.status === 'idle' && <p className="text-xs text-muted mt-2">아직 분석하지 않았습니다</p>}
                {it.status === 'pending' && <p className="text-xs text-muted mt-2">분석 대기 중</p>}
                {it.status === 'analyzing' && (
                  <p className="text-xs text-apricot mt-2 flex items-center gap-1">
                    <Loader2 size={13} className="animate-spin" /> AI가 사진을 보는 중…
                  </p>
                )}
                {it.status === 'error' && <p className="text-xs text-pink mt-2">{it.error}</p>}
                {it.status === 'done' && it.analysis && !it.analysis.isFood && (
                  <p className="text-xs text-pink mt-2">음식 사진이 아닌 것 같습니다: {it.analysis.note}</p>
                )}
                {it.status === 'done' && it.analysis?.isFood && (
                  <div className="mt-2">
                    <FoodList foods={it.analysis.foods} />
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="text-xs text-muted whitespace-nowrap">단백질</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={it.protein}
                        onChange={(e) => updateItem(it.id, { protein: Number(e.target.value) || 0 })}
                        className="w-20 px-2 py-1 border border-border rounded text-sm font-medium text-apricot"
                      />
                      <span className="text-xs text-muted">g</span>
                      <span
                        className={`text-[11px] whitespace-nowrap px-2 py-0.5 rounded-full ml-auto ${
                          it.analysis.confidence === '높음'
                            ? 'bg-diet-good/10 text-diet-good'
                            : it.analysis.confidence === '보통'
                              ? 'bg-apricot/10 text-apricot'
                              : 'bg-pink/10 text-pink'
                        }`}
                      >
                        신뢰도 {it.analysis.confidence}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-0.5 list-disc pl-4 text-xs text-muted">
                      <li>
                        탄수화물 {it.analysis.nutrition.carbs}g, 지방 {it.analysis.nutrition.fat}g
                      </li>
                      <li>열량 {it.analysis.nutrition.calories}kcal</li>
                      {noteLines(it.analysis.note).map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                    <MicroList micros={it.analysis.micros} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 업로드한 사진 기준 평균 */}
      {doneItems.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="bg-surface rounded-lg p-4">
            <p className="text-xs text-muted">하루 평균 단백질</p>
            <p className="text-2xl font-bold text-navy mt-1">
              {batchAverages.perDay}
              <span className="text-sm text-muted font-medium ml-1">g/일</span>
            </p>
            <p className="text-[11px] text-muted mt-1">{batchAverages.dayCount}일 기준</p>
          </div>
          <div className="bg-surface rounded-lg p-4">
            <p className="text-xs text-muted">한 끼 평균 단백질</p>
            <p className="text-2xl font-bold text-apricot mt-1">
              {batchAverages.perMeal}
              <span className="text-sm text-muted font-medium ml-1">g/끼</span>
            </p>
            <p className="text-[11px] text-muted mt-1">사진 {batchAverages.mealCount}장 기준</p>
          </div>
        </div>
      )}

      {/* 버튼 */}
      {items.length > 0 && (onSave || running || readyCount > 0) && (
        <div className="flex flex-col sm:flex-row gap-2 mt-4">
          {startOnClick && readyCount > 0 && (
            <button
              onClick={startAnalysis}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-navy text-white rounded-lg text-sm font-medium"
            >
              <Sparkles size={16} />
              AI로 식단 분석하기 ({readyCount}장)
            </button>
          )}
          {(running || (errorCount > 0 && !startOnClick)) && (
            <button
              onClick={retryFailed}
              disabled={running || !hasKey}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-navy text-white rounded-lg text-sm disabled:opacity-40"
            >
              {running ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {running ? `분석 중… (${waitingCount}장 남음)` : `실패한 사진 다시 분석 (${errorCount}장)`}
            </button>
          )}
          {onSave && (!startOnClick || doneItems.length > 0) && (
            <button
              onClick={saveAll}
              disabled={running || saving || doneItems.length === 0}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-navy text-white rounded-lg text-sm disabled:opacity-40"
            >
              <Check size={16} />
              {saving ? savingLabel : `${saveLabel} (${doneItems.length}건)`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
