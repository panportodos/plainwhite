// 식이 관리 페이지 - 환자별 체질 맞춤 식단 가이드 및 기록

import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useRef, useState, useMemo } from 'react';
import { ArrowLeft, Camera, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { getPatientById, getMealRecords, deleteMealRecord, saveMealRecord, updateMealRecord } from '../lib/storage';
import { todayString } from '../lib/careList';
import { proteinTarget as getProteinTarget } from '../lib/proteinAdvice';
import { calcProteinAverages } from '../lib/mealPhotoAnalysis';
import { sumMicros } from '../lib/micros';
import { MealPhotoUploader } from '../components/MealPhotoUploader';
import { MealAdviceCard } from '../components/MealAdviceCard';
import { MealCalendar } from '../components/MealCalendar';
import { MealEditForm } from '../components/MealEditForm';
import { MicroList } from '../components/MicroList';
import { adviseMeals } from '../lib/mealAdvice';
import { monthDay } from '../lib/mealCalendar';
import { getDietByConstitution } from '../lib/dietByConstitution';
import { ConstitutionBadge } from '../components/ConstitutionBadge';
import type { MealRecord } from '../lib/types';

export function DietManagement() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') ?? todayString());
  // 대시보드의 '새로 입력된 식단'에서 왔으면 식단 사진이 바로 보이도록 이동
  const recordsRef = useRef<HTMLDivElement>(null);
  const fromDashboard = searchParams.has('date');
  useEffect(() => {
    if (fromDashboard) recordsRef.current?.scrollIntoView();
  }, [fromDashboard]);
  const today = todayString();
  const [movedTo, setMovedTo] = useState<string | null>(null); // 방금 고친 식단이 옮겨 간 날짜
  const selectDate = (date: string) => {
    setSelectedDate(date);
    setMovedTo(null);
  };
  const [showUploader, setShowUploader] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0); // 저장·삭제 후 목록 새로고침용

  // 환자 데이터
  const patient = useMemo(() => (id ? getPatientById(id) : null), [id]);

  // 체질별 식이 가이드
  const dietGuide = useMemo(() => {
    if (!patient) return null;
    return getDietByConstitution(patient.constitution);
  }, [patient]);

  // 이 환자의 전체 식단 기록 (저장된 기록 포함)
  const allMealRecords = useMemo(() => {
    if (!id) return [];
    return getMealRecords(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, refreshKey]);

  // 해당 날짜의 식단 기록
  const mealRecords = useMemo(
    () =>
      allMealRecords
        .filter((record) => record.recordedAt.startsWith(selectedDate))
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)),
    [allMealRecords, selectedDate]
  );

  // 평균 단백질 섭취량 (전체 기록 기준)
  const proteinAverages = useMemo(() => calcProteinAverages(allMealRecords), [allMealRecords]);

  const handleDelete = (recordId: string) => {
    if (!window.confirm('이 식단 기록을 삭제할까요?')) return;
    deleteMealRecord(recordId);
    setRefreshKey((k) => k + 1);
  };

  const handleUpdate = (record: MealRecord) => {
    updateMealRecord(record);
    const date = record.recordedAt.slice(0, 10);
    setMovedTo(date === selectedDate ? null : date);
    setRefreshKey((k) => k + 1);
  };

  // 영양소 합계 계산
  const dailyTotals = useMemo(() => {
    const total = mealRecords.reduce(
      (acc, record) => ({
        protein: acc.protein + record.nutrition.protein,
        carbs: acc.carbs + record.nutrition.carbs,
        fat: acc.fat + record.nutrition.fat,
        calories: acc.calories + record.nutrition.calories,
      }),
      { protein: 0, carbs: 0, fat: 0, calories: 0 }
    );
    const round1 = (n: number) => Math.round(n * 10) / 10;
    return { ...total, protein: round1(total.protein), carbs: round1(total.carbs), fat: round1(total.fat) };
  }, [mealRecords]);
  const dailyMicros = useMemo(() => sumMicros(mealRecords), [mealRecords]);

  // 하루 단백질 목표량 (대시보드의 섭취 부족 목록과 같은 계산)
  const proteinTarget = useMemo(() => (patient ? getProteinTarget(patient.weight, patient.age) : 0), [patient]);

  const advice = useMemo(
    () => (patient ? adviseMeals(mealRecords, patient, dietGuide ?? undefined) : null),
    [mealRecords, patient, dietGuide]
  );

  if (!patient) {
    return <div className="p-8 text-muted">환자를 찾을 수 없습니다.</div>;
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* 상단 헤더 */}
      <div className="bg-white border-b border-border px-4 sm:px-8 py-6">
        <button
          onClick={() => navigate(`/patients/${id}`)}
          className="flex items-center gap-2 text-muted hover:text-ink mb-4"
        >
          <ArrowLeft size={18} />
          <span className="text-sm">환자 상세로 돌아가기</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <ConstitutionBadge constitution={patient.constitution} showLabel />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-ink">{patient.name} 님의 식이 관리</h1>
              <p className="text-sm text-muted mt-1">체질 맞춤 식단 가이드 및 기록</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-8 max-w-[1200px] mx-auto space-y-4 lg:space-y-6">
        <MealCalendar
          meals={allMealRecords}
          selected={selectedDate}
          today={today}
          proteinTarget={proteinTarget}
          onSelect={selectDate}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
          {/* 왼쪽: 섭취 제안과 체질별 식이 가이드 */}
          <div className="space-y-6">
            <MealAdviceCard dateLabel={monthDay(selectedDate)} advice={advice} />
            {!dietGuide ? (
              <p className="bg-white rounded-card border border-border p-4 sm:p-6 text-sm text-muted">
                체질을 정하면 체질에 맞는 식이 원칙이 나옵니다.
              </p>
            ) : (
              <>
            {/* 식이 원칙 */}
            <div className="bg-white rounded-card border border-border p-4 sm:p-6">
              <h2 className="text-lg font-bold text-ink mb-4">
                {patient.constitution} 식이 원칙
              </h2>
              <p className="text-sm text-ink leading-relaxed bg-surface p-4 rounded-lg">
                {dietGuide.guideline}
              </p>
            </div>

            {/* 권장 음식 */}
            <div className="bg-white rounded-card border border-border p-4 sm:p-6">
              <h3 className="text-base font-bold text-ink mb-3 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-diet-good"></div>
                권장 음식
              </h3>
              <div className="flex flex-wrap gap-2">
                {dietGuide.recommended.map((food) => (
                  <span
                    key={food}
                    className="px-3 py-1.5 bg-diet-good/10 text-diet-good text-sm rounded-full"
                  >
                    {food}
                  </span>
                ))}
              </div>
            </div>

            {/* 절제 음식 */}
            <div className="bg-white rounded-card border border-border p-4 sm:p-6">
              <h3 className="text-base font-bold text-ink mb-3 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-diet-caution"></div>
                절제 음식
              </h3>
              <div className="flex flex-wrap gap-2">
                {dietGuide.restricted.map((food) => (
                  <span
                    key={food}
                    className="px-3 py-1.5 bg-diet-caution/10 text-diet-caution text-sm rounded-full"
                  >
                    {food}
                  </span>
                ))}
              </div>
            </div>
              </>
            )}
          </div>

          {/* 오른쪽: 고른 날의 식단 기록 (휴대폰에서는 먼저 보이도록 위로) */}
          <div className="space-y-6 order-first lg:order-none">
            {/* 사진 업로드 (AI 분석) */}
            {showUploader && id && (
              <MealPhotoUploader
                patientId={id}
                onClose={() => setShowUploader(false)}
                onSave={(records) => {
                  records.forEach((record) => saveMealRecord(record));
                  setShowUploader(false);
                  setRefreshKey((k) => k + 1);
                }}
              />
            )}

            {/* 평균 단백질 섭취량 */}
            <div className="bg-white rounded-card border border-border p-4 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-4">
                <h2 className="text-lg font-bold text-ink">평균 단백질 섭취량</h2>
                {proteinAverages.firstDate && (
                  <span className="text-xs text-muted">
                    {proteinAverages.firstDate} ~ {proteinAverages.lastDate}
                  </span>
                )}
              </div>
              {proteinAverages.mealCount === 0 ? (
                <p className="text-sm text-muted">아직 기록이 없습니다. 식단 사진을 올려 보세요.</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-surface rounded-lg p-4">
                      <p className="text-xs text-muted">하루 평균</p>
                      <p className="text-2xl font-bold text-navy mt-1">
                        {proteinAverages.perDay}
                        <span className="text-sm text-muted font-medium ml-1">g/일</span>
                      </p>
                      <p className="text-[11px] text-muted mt-1">
                        목표 {proteinTarget}g 대비 {Math.round((proteinAverages.perDay / proteinTarget) * 100)}%
                      </p>
                    </div>
                    <div className="bg-surface rounded-lg p-4">
                      <p className="text-xs text-muted">한 끼 평균</p>
                      <p className="text-2xl font-bold text-apricot mt-1">
                        {proteinAverages.perMeal}
                        <span className="text-sm text-muted font-medium ml-1">g/끼</span>
                      </p>
                      <p className="text-[11px] text-muted mt-1">
                        {proteinAverages.dayCount}일 · {proteinAverages.mealCount}끼 기록
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted mt-3">
                    하루 평균은 기록이 있는 날만으로 계산합니다. 사진을 찍지 않은 끼니가 있으면 실제보다 낮게 나올 수 있습니다.
                  </p>
                </>
              )}
            </div>

            {/* 영양소 요약 */}
            <div className="bg-white rounded-card border border-border p-4 sm:p-6">
              <h2 className="text-lg font-bold text-ink mb-4">{monthDay(selectedDate)} 영양소</h2>

              <div className="space-y-4">
                {/* 단백질 */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-ink">단백질</span>
                    <span className="text-sm text-muted">
                      {dailyTotals.protein}g / {proteinTarget}g
                    </span>
                  </div>
                  <div className="h-2 bg-surface rounded-full overflow-hidden">
                    <div
                      className="h-full bg-apricot rounded-full transition-all"
                      style={{
                        width: `${Math.min((dailyTotals.protein / proteinTarget) * 100, 100)}%`,
                      }}
                    ></div>
                  </div>
                </div>

                {/* 탄수화물 */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-ink">탄수화물</span>
                    <span className="text-sm text-muted">{dailyTotals.carbs}g</span>
                  </div>
                  <div className="h-2 bg-surface rounded-full overflow-hidden">
                    <div
                      className="h-full bg-diet-carbs rounded-full"
                      style={{ width: `${Math.min((dailyTotals.carbs / 200) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>

                {/* 지방 */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium text-ink">지방</span>
                    <span className="text-sm text-muted">{dailyTotals.fat}g</span>
                  </div>
                  <div className="h-2 bg-surface rounded-full overflow-hidden">
                    <div
                      className="h-full bg-diet-fat rounded-full"
                      style={{ width: `${Math.min((dailyTotals.fat / 60) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>

                {/* 칼로리 */}
                <div className="pt-2 border-t border-border">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-ink">총 칼로리</span>
                    <span className="text-lg font-bold text-apricot">{dailyTotals.calories} kcal</span>
                  </div>
                </div>
              </div>
              <MicroList micros={dailyMicros?.micros} />
              {dailyMicros && dailyMicros.count < mealRecords.length && (
                <p className="mt-1 text-[11px] text-muted">
                  비타민·미네랄은 식단 {mealRecords.length}건 중 값이 있는 {dailyMicros.count}건만 더했습니다.
                </p>
              )}
            </div>

            {/* 식단 기록 목록 */}
            <div ref={recordsRef} className="scroll-mt-4 bg-white rounded-card border border-border p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-ink">{monthDay(selectedDate)} 식단 기록</h2>
                <button
                  onClick={() => setShowUploader(true)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-navy text-white rounded-lg hover:bg-opacity-90 text-sm"
                >
                  <Plus size={16} />
                  <span>사진으로 추가</span>
                </button>
              </div>

              {movedTo && (
                <p role="status" className="mb-3 flex items-center justify-between gap-3 text-sm text-ink">
                  식단을 {monthDay(movedTo)}로 옮겼습니다.
                  <button onClick={() => selectDate(movedTo)} className="shrink-0 underline">
                    {monthDay(movedTo)} 보기
                  </button>
                </p>
              )}

              {mealRecords.length === 0 ? (
                <div className="text-center py-12 text-muted">
                  <Camera size={48} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">이 날에 기록된 식단이 없습니다.</p>
                  <p className="text-xs mt-1">식단을 촬영하여 기록해 보세요.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {mealRecords.map((record) => (
                    <MealRecordCard
                      key={record.id}
                      record={record}
                      today={today}
                      onUpdate={handleUpdate}
                      onDelete={() => handleDelete(record.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 식단 기록 카드 컴포넌트
function MealRecordCard({
  record,
  today,
  onUpdate,
  onDelete,
}: {
  record: MealRecord;
  today: string;
  onUpdate: (record: MealRecord) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const time = new Date(record.recordedAt).toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="border border-border rounded-lg p-4 hover:bg-surface transition-colors">
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-medium text-muted">{record.mealType}</span>
            <span className="text-xs text-muted">{time}</span>
            {(record.people ?? 1) > 1 && (
              <span className="text-xs text-muted">{record.people}명 식사</span>
            )}
            {record.registeredAt && <span className="text-xs text-muted">
                환자 입력{record.reported && ` (${record.reported.height}cm, ${record.reported.weight}kg)`}
              </span>}
            {record.source === 'ai-photo' && (
              <span className="flex items-center gap-1 text-[11px] text-apricot">
                <Sparkles size={11} /> AI 추정
              </span>
            )}
          </div>
          <h4 className="text-sm font-medium text-ink mt-1">{record.foodName}</h4>
          {record.aiFoods && record.aiFoods.length > 0 && (
            <p className="text-[11px] text-muted mt-1">
              {record.aiFoods.map((f) => `${f.name} ${f.protein}g`).join(' · ')}
            </p>
          )}
        </div>
        <div className="flex items-start gap-2 shrink-0">
          {record.imageUrl?.startsWith('data:') ? (
            <img src={record.imageUrl} alt="" className="w-28 h-28 object-cover rounded-lg" />
          ) : record.imageUrl ? (
            <div className="w-16 h-16 bg-surface rounded-lg flex items-center justify-center">
              <Camera size={20} className="text-muted" />
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <button
              onClick={() => setEditing(!editing)}
              aria-expanded={editing}
              className="p-1.5 text-muted hover:text-ink"
              aria-label="날짜, 시간, 인원 고치기"
            >
              <Pencil size={16} />
            </button>
            <button onClick={onDelete} className="p-1.5 text-muted hover:text-pink" aria-label="기록 삭제">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <MealEditForm
          record={record}
          today={today}
          onCancel={() => setEditing(false)}
          onSave={(next) => {
            setEditing(false);
            onUpdate(next);
          }}
        />
      )}

      <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-border">
        <div className="text-center">
          <p className="text-xs text-muted">단백질</p>
          <p className="text-sm font-medium text-apricot">{record.nutrition.protein}g</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted">탄수화물</p>
          <p className="text-sm font-medium text-ink">{record.nutrition.carbs}g</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted">지방</p>
          <p className="text-sm font-medium text-ink">{record.nutrition.fat}g</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted">칼로리</p>
          <p className="text-sm font-medium text-ink">{record.nutrition.calories}</p>
        </div>
      </div>
      <MicroList micros={record.micros} />
    </div>
  );
}
