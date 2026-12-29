// 설정 페이지 - 시스템 설정 및 체질별 음식 관리

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Topbar } from '../components/Topbar';
import { DIET_BY_CONSTITUTION } from '../lib/dietByConstitution';
import { Building2, Users as UsersIcon, Database, AlertCircle, QrCode, Sparkles } from 'lucide-react';
import { getApiKey, setApiKey } from '../lib/mealPhotoAnalysis';
import { IntakeQr } from '../components/IntakeQr';
import { PasswordCard } from '../components/PasswordCard';
import { isDemoAccount, useAccount } from '../lib/auth';
import { clearClinicRecords } from '../lib/clinicStorage';
import { getAllInbodyRecords, getAllPatients, getMealRecords } from '../lib/storage';
import type { ConstitutionDiet } from '../lib/types';
import { CONSTITUTION_MAP } from '../lib/constants';

export function Settings() {
  const account = useAccount();
  const [searchParams] = useSearchParams();
  const [selectedTab, setSelectedTab] = useState<'clinic' | 'diet' | 'data' | 'ai' | 'intake'>(() => {
    const tab = searchParams.get('tab');
    return tab === 'ai' || tab === 'intake' ? tab : 'clinic';
  });

  return (
    <div>
      <Topbar
        title="설정"
        subtitle="시스템 설정 및 데이터를 관리합니다"
      />

      <div className="p-4 sm:p-8 max-w-[1200px]">
        {/* 탭 메뉴 */}
        <div className="flex sm:gap-2 mb-6 border-b border-border overflow-x-auto">
          <button
            onClick={() => setSelectedTab('clinic')}
            className={`shrink-0 whitespace-nowrap px-2.5 sm:px-4 py-3 text-sm font-medium transition-colors ${
              selectedTab === 'clinic'
                ? 'text-navy border-b-2 border-navy'
                : 'text-muted hover:text-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              <Building2 size={16} className="hidden sm:block" />
              <span>한의원 정보</span>
            </div>
          </button>
          <button
            onClick={() => setSelectedTab('diet')}
            className={`shrink-0 whitespace-nowrap px-2.5 sm:px-4 py-3 text-sm font-medium transition-colors ${
              selectedTab === 'diet'
                ? 'text-navy border-b-2 border-navy'
                : 'text-muted hover:text-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              <UsersIcon size={16} className="hidden sm:block" />
              <span>체질별 음식</span>
            </div>
          </button>
          <button
            onClick={() => setSelectedTab('data')}
            className={`shrink-0 whitespace-nowrap px-2.5 sm:px-4 py-3 text-sm font-medium transition-colors ${
              selectedTab === 'data'
                ? 'text-navy border-b-2 border-navy'
                : 'text-muted hover:text-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              <Database size={16} className="hidden sm:block" />
              <span>데이터 관리</span>
            </div>
          </button>
          <button
            onClick={() => setSelectedTab('ai')}
            className={`shrink-0 whitespace-nowrap px-2.5 sm:px-4 py-3 text-sm font-medium transition-colors ${
              selectedTab === 'ai'
                ? 'text-navy border-b-2 border-navy'
                : 'text-muted hover:text-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="hidden sm:block" />
              <span>AI 분석</span>
            </div>
          </button>
          <button
            onClick={() => setSelectedTab('intake')}
            className={`shrink-0 whitespace-nowrap px-2.5 sm:px-4 py-3 text-sm font-medium transition-colors ${
              selectedTab === 'intake'
                ? 'text-navy border-b-2 border-navy'
                : 'text-muted hover:text-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              <QrCode size={16} className="hidden sm:block" />
              <span>식단 QR</span>
            </div>
          </button>
        </div>

        {/* 식단 QR 탭 */}
        {selectedTab === 'intake' && <IntakeQr />}

        {/* 한의원 정보 탭 */}
        {selectedTab === 'clinic' && (
          <div className="bg-white border border-border rounded-card p-4 sm:p-8">
            <div className="flex items-center gap-2 mb-6">
              <Building2 size={20} className="text-navy" />
              <h2 className="text-lg font-bold text-ink">한의원 정보</h2>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-ink mb-2">한의원명</label>
                <input
                  type="text"
                  defaultValue={account?.clinicName}
                  className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-ink mb-2">대표 한의사</label>
                <input
                  type="text"
                  defaultValue={account?.doctorName}
                  className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-ink mb-2">전화번호</label>
                  <input
                    type="tel"
                    defaultValue="02-1234-5678"
                    className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink mb-2">팩스</label>
                  <input
                    type="tel"
                    defaultValue="02-1234-5679"
                    className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink mb-2">주소</label>
                <input
                  type="text"
                  defaultValue="서울특별시 강남구 테헤란로 123"
                  className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
                />
              </div>

              <div className="pt-4">
                <button className="px-6 py-2 bg-navy text-white rounded-lg hover:bg-opacity-90 text-sm font-medium">
                  저장
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedTab === 'clinic' && !isDemoAccount() && <PasswordCard />}

        {/* 체질별 음식 탭 */}
        {selectedTab === 'diet' && (
          <div className="space-y-6">
            {DIET_BY_CONSTITUTION.map((diet) => (
              <DietSettingCard key={diet.constitution} diet={diet} />
            ))}
          </div>
        )}

        {/* AI 분석 탭 */}
        {selectedTab === 'ai' && <AiSettings />}

        {/* 데이터 관리 탭 */}
        {selectedTab === 'data' && (
          <div className="bg-white border border-border rounded-card p-4 sm:p-8">
            <div className="flex items-center gap-2 mb-6">
              <Database size={20} className="text-navy" />
              <h2 className="text-lg font-bold text-ink">데이터 관리</h2>
            </div>

            <div className="space-y-6">
              {/* 데이터 초기화 경고 */}
              <div className="bg-pink/10 border border-pink/30 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle size={20} className="text-pink flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-pink mb-1">주의사항</h3>
                    <p className="text-sm text-ink">
                      데이터 초기화는 되돌릴 수 없습니다.
                      Phase 2에서 API 연동 시 백업 기능이 추가될 예정입니다.
                    </p>
                  </div>
                </div>
              </div>

              {/* 데이터 통계 */}
              <div>
                <h3 className="text-sm font-medium text-ink mb-3">현재 저장된 데이터</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <div className="bg-surface rounded-lg p-4">
                    <div className="text-xs text-muted mb-1">환자 데이터</div>
                    <div className="text-2xl font-bold text-navy">{getAllPatients().length}명</div>
                  </div>
                  <div className="bg-surface rounded-lg p-4">
                    <div className="text-xs text-muted mb-1">인바디 기록</div>
                    <div className="text-2xl font-bold text-apricot">{getAllInbodyRecords().length}회</div>
                  </div>
                  <div className="bg-surface rounded-lg p-4">
                    <div className="text-xs text-muted mb-1">식단 기록</div>
                    <div className="text-2xl font-bold text-pink">{getMealRecords().length}건</div>
                  </div>
                </div>
              </div>

              {/* 데이터 내보내기/가져오기 */}
              <div>
                <h3 className="text-sm font-medium text-ink mb-3">데이터 백업 (Phase 2 예정)</h3>
                <div className="flex flex-wrap gap-3">
                  <button
                    disabled
                    className="px-4 py-2 border border-border rounded-lg text-sm text-muted bg-surface cursor-not-allowed"
                  >
                    데이터 내보내기 (CSV)
                  </button>
                  <button
                    disabled
                    className="px-4 py-2 border border-border rounded-lg text-sm text-muted bg-surface cursor-not-allowed"
                  >
                    데이터 가져오기
                  </button>
                </div>
              </div>

              {/* 데이터 초기화 */}
              <div className="pt-4 border-t border-border">
                <h3 className="text-sm font-medium text-ink mb-3">초기화</h3>
                <button
                  onClick={async () => {
                    if (!confirm('정말로 이 한의원의 모든 데이터를 초기화하시겠습니까?\n모든 기기에서 지워지며 되돌릴 수 없습니다.')) return;
                    try {
                      await clearClinicRecords();
                      window.location.reload();
                    } catch (e) {
                      alert(e instanceof Error ? e.message : '초기화하지 못했습니다.');
                    }
                  }}
                  className="px-4 py-2 bg-pink text-white rounded-lg hover:bg-opacity-90 text-sm font-medium"
                >
                  모든 데이터 초기화
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// 체질별 음식 설정 카드
function DietSettingCard({ diet }: { diet: ConstitutionDiet }) {
  const color = CONSTITUTION_MAP[diet.constitution].color;
  return (
    <div className="bg-white border border-border rounded-card p-4 sm:p-6">
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-medium"
          style={{ backgroundColor: `${color}15`, color }}
        >
          {diet.hanja}
        </div>
        <div>
          <h3 className="text-base font-bold text-ink">{diet.constitution}</h3>
          <p className="text-xs text-muted">{diet.productName}</p>
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium text-ink mb-2">식이 가이드</label>
        <textarea
          defaultValue={diet.guideline}
          rows={2}
          className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot resize-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm font-medium text-ink mb-2">권장 음식</label>
          <textarea
            defaultValue={diet.recommended.join(', ')}
            rows={3}
            className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot resize-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-ink mb-2">절제 음식</label>
          <textarea
            defaultValue={diet.restricted.join(', ')}
            rows={3}
            className="w-full px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot resize-none"
          />
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium text-ink mb-2">
          담백환 복용 시 단백질 목표 가산값 (g)
        </label>
        <input
          type="number"
          defaultValue={diet.proteinBonus}
          className="w-32 px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
        />
      </div>

      <div className="flex justify-end">
        <button className="px-4 py-2 bg-navy text-white rounded-lg hover:bg-opacity-90 text-sm font-medium">
          저장
        </button>
      </div>
    </div>
  );
}

// AI 분석 설정 - Claude API 키 입력
function AiSettings() {
  const [key, setKey] = useState(getApiKey());
  const [saved, setSaved] = useState(!!getApiKey());

  const masked = (k: string) => (k.length > 12 ? `${k.slice(0, 10)}…${k.slice(-4)}` : '••••');

  return (
    <div className="bg-white border border-border rounded-card p-4 sm:p-8">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={20} className="text-navy" />
        <h2 className="text-lg font-bold text-ink">식단 사진 AI 분석</h2>
      </div>
      <p className="text-sm text-muted mb-6">
        식이 관리 화면에서 식사 사진을 올리면 Claude가 음식과 양을 보고 단백질량을 추정합니다.
      </p>

      <label className="block text-sm font-medium text-ink mb-2">Claude API 키</label>
      {saved && (
        <p className="text-sm text-diet-good mb-2">저장됨: {masked(getApiKey())}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="sk-ant-..."
          autoComplete="off"
          className="w-full sm:w-auto sm:flex-1 px-4 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-apricot"
        />
        <button
          onClick={() => {
            setApiKey(key);
            setSaved(!!key.trim());
          }}
          className="px-4 py-2 bg-navy text-white rounded-lg text-sm"
        >
          저장
        </button>
        <button
          onClick={() => {
            setApiKey('');
            setKey('');
            setSaved(false);
          }}
          className="px-4 py-2 border border-border rounded-lg text-sm text-ink"
        >
          지우기
        </button>
      </div>

      <div className="mt-6 bg-surface rounded-lg p-4 text-sm text-ink space-y-2">
        <p className="font-medium">알아두실 점</p>
        <ul className="list-disc pl-5 space-y-1 text-muted">
          <li>API 키는 platform.claude.com의 API Keys 메뉴에서 만들 수 있습니다. 사용량만큼 요금이 부과됩니다.</li>
          <li>키는 이 브라우저에만 저장되며 서버나 GitHub로 보내지지 않습니다. 공용 PC에서는 사용 후 '지우기'를 눌러 주세요.</li>
          <li>분석할 때 사진이 Anthropic(Claude) 서버로 전송됩니다. 얼굴 등 환자를 알아볼 수 있는 부분이 찍히지 않게 해 주세요.</li>
          <li>AI 추정값은 참고용입니다. 저장 전에 단백질 값을 확인하고 필요하면 고쳐 주세요.</li>
        </ul>
      </div>
    </div>
  );
}
