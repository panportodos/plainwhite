// 대시보드 페이지

import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Topbar } from '../components/Topbar';
import { StatCard } from '../components/StatCard';
import { CareListCard, LowProteinCard, MostImprovedCard } from '../components/CareLists';
import { getAllPatients, getInbodyRecords, getMealRecords, getTodaySchedule } from '../lib/storage';
import { getCareList, getLowProtein, getMostImproved, todayString } from '../lib/careList';
import { calculateDashboardStats } from '../lib/stats';
import { UserPlus, Clock } from 'lucide-react';

export function Dashboard() {
  const navigate = useNavigate();

  // 데이터 로드
  const patients = useMemo(() => getAllPatients(), []);
  const inbodyRecords = useMemo(() => getInbodyRecords(), []);
  const mealRecords = useMemo(() => getMealRecords(), []);
  const todaySchedule = useMemo(() => getTodaySchedule(), []);

  // 통계 계산
  const stats = useMemo(
    () => calculateDashboardStats(patients, inbodyRecords),
    [patients, inbodyRecords]
  );

  // 챙길 환자 목록
  const careList = useMemo(
    () => getCareList(patients, inbodyRecords, todayString()),
    [patients, inbodyRecords]
  );
  const mostImproved = useMemo(() => getMostImproved(patients, inbodyRecords), [patients, inbodyRecords]);
  const lowProtein = useMemo(() => getLowProtein(patients, mealRecords), [patients, mealRecords]);

  // 오늘 날짜
  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  return (
    <div>
      <Topbar
        title="대시보드"
        subtitle={today}
        actions={
          <button
            onClick={() => navigate('/patients/new')}
            className="flex items-center gap-2 px-4 py-2 bg-navy text-white rounded-lg hover:bg-opacity-90 transition-colors"
          >
            <UserPlus size={18} />
            <span className="text-sm font-medium">신규 환자</span>
          </button>
        }
      />

      <div className="p-4 sm:p-8 max-w-[1440px]">
        {/* 요약 카드 4개 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-6 mb-8">
          <StatCard
            label="관리 환자 수"
            value={stats.totalPatients}
            unit="명"
          />
          <StatCard
            label="복용 중 환자 수"
            value={stats.activeTaking}
            unit="명"
            highlightColor="var(--color-apricot)"
          />
          <StatCard
            label="이번 주 인바디 검사"
            value={stats.weeklyTests}
            unit="건"
          />
          <StatCard
            label="단백질 개선율"
            value={stats.proteinImprovement}
            unit="%"
            highlightColor="var(--color-navy)"
            trend={stats.proteinImprovement > 50 ? 'up' : 'neutral'}
          />
        </div>

        {/* 오늘 챙길 환자 + 일정 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
          <CareListCard items={careList} className="lg:col-span-2" />

          {/* 오늘 일정 (1칸) */}
          <div className="bg-white border border-border rounded-card p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock size={18} className="text-navy" />
              <h2 className="text-lg font-medium text-ink">오늘 일정</h2>
            </div>
            <div className="space-y-3">
              {todaySchedule.length === 0 ? (
                <p className="text-sm text-muted">오늘 예정된 일정이 없습니다.</p>
              ) : (
                todaySchedule.map((item) => {
                  const time = new Date(item.scheduledAt).toLocaleTimeString('ko-KR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 p-3 bg-surface rounded-inner"
                    >
                      <div className="flex-1">
                        <div className="text-sm font-medium text-ink">
                          {item.patientName}
                        </div>
                        <div className="text-xs text-muted mt-0.5">
                          {item.type}
                        </div>
                      </div>
                      <div className="text-xs font-medium text-navy">
                        {time}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* 가장 좋아진 환자 + 섭취 부족 환자 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 mt-4 lg:mt-6 items-start">
          <MostImprovedCard items={mostImproved} />
          <LowProteinCard items={lowProtein} />
        </div>
      </div>
    </div>
  );
}
