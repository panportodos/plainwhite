// 담백보감 메인 앱

import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { Dashboard } from './pages/Dashboard';
import { Patients } from './pages/Patients';
import { PatientDetail } from './pages/PatientDetail';
import { DietManagement } from './pages/DietManagement';
import { InbodyScan } from './pages/InbodyScan';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { Engagement } from './pages/Engagement';
import { Login } from './pages/Login';
import { useAccount, watchSession } from './lib/auth';

function App() {
  const account = useAccount();
  // 로그인하기 전에는 환자 화면을 아예 만들지 않음
  return account ? <ClinicApp /> : <Login />;
}

function ClinicApp() {
  useEffect(() => watchSession(), []);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientDetail />} />
          <Route path="/patients/:id/diet" element={<DietManagement />} />
          <Route path="/patients/:id/inbody" element={<InbodyScan />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/engagement" element={<Engagement />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
}

export default App;
