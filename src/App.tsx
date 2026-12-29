// 담백보감 메인 앱

import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { Dashboard } from './pages/Dashboard';
import { Patients } from './pages/Patients';
import { NewPatient } from './pages/NewPatient';
import { PatientDetail } from './pages/PatientDetail';
import { DietManagement } from './pages/DietManagement';
import { InbodyScan } from './pages/InbodyScan';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { Engagement } from './pages/Engagement';
import { MealInbox } from './pages/MealInbox';
import { Login } from './pages/Login';
import { SaveStatusBanner } from './components/SaveStatusBanner';
import { restoreSession, useAccount, watchSession } from './lib/auth';
import { refreshFromServer } from './lib/clinicStorage';

function App() {
  const account = useAccount();
  useEffect(() => void restoreSession(), []);
  // 로그인하기 전에는 환자 화면을 아예 만들지 않음
  return account ? <ClinicApp /> : <Login />;
}

function ClinicApp() {
  useEffect(() => watchSession(), []);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppLayout>
        <SaveStatusBanner />
        <ClinicRoutes />
      </AppLayout>
    </BrowserRouter>
  );
}

// 입력 중인 내용이 사라지지 않도록, 이런 화면에서는 새 기록이 와도 화면을 다시 그리지 않음
const FORM_PAGE = /\/(new|inbody|diet|settings|intake)$/;

function ClinicRoutes() {
  const { pathname } = useLocation();
  const [version, setVersion] = useState(0);

  // 창으로 돌아왔을 때 다른 기기에서 저장한 기록을 가져옴
  useEffect(() => {
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      const changed = await refreshFromServer();
      const typing = document.activeElement?.matches('input, textarea, select');
      if (changed && !typing && !FORM_PAGE.test(pathname)) setVersion((v) => v + 1);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [pathname]);

  return (
        <Routes key={version}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/new" element={<NewPatient />} />
          <Route path="/patients/:id" element={<PatientDetail />} />
          <Route path="/patients/:id/diet" element={<DietManagement />} />
          <Route path="/patients/:id/inbody" element={<InbodyScan />} />
          <Route path="/intake" element={<MealInbox />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/engagement" element={<Engagement />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
  );
}

export default App;
