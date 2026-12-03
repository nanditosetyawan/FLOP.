import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FlopProvider } from './context/FlopContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { KycProfilePage } from './pages/KycProfilePage';
import { DashboardPage } from './pages/DashboardPage';
import { TransferPage } from './pages/TransferPage';
import { QrisPage } from './pages/QrisPage';
import { VaPage } from './pages/VaPage';
import { EwalletPage } from './pages/EwalletPage';
import { TransferResultPage } from './pages/TransferResultPage';
import { HistoryPage } from './pages/HistoryPage';
import { ArusModalOverviewPage } from './pages/ArusModalOverviewPage';
import { ArusModalConsentPage } from './pages/ArusModalConsentPage';
import { ArusModalApplyPage } from './pages/ArusModalApplyPage';
import { ArusModalStatusPage } from './pages/ArusModalStatusPage';
import { B2bPortalPage } from './pages/B2bPortalPage';
import { B2bSandboxPage } from './pages/B2bSandboxPage';
import { PartnerArusModalPage } from './pages/PartnerArusModalPage';
import { OpsReconciliationPage } from './pages/OpsReconciliationPage';
import { OpsObservabilityPage } from './pages/OpsObservabilityPage';

export default function App() {
  return (
    <FlopProvider>
      <BrowserRouter>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0E232F] focus:text-white focus:font-bold"
        >
          Lewati ke konten utama
        </a>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/kyc" element={<KycProfilePage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/payments/transfer" element={<TransferPage />} />
          <Route path="/payments/qris" element={<QrisPage />} />
          <Route path="/payments/va" element={<VaPage />} />
          <Route path="/payments/ewallet" element={<EwalletPage />} />
          <Route path="/payments/result/:id" element={<TransferResultPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/arusmodal" element={<ArusModalOverviewPage />} />
          <Route path="/arusmodal/consent" element={<ArusModalConsentPage />} />
          <Route path="/arusmodal/apply" element={<ArusModalApplyPage />} />
          <Route path="/arusmodal/applications/:id" element={<ArusModalStatusPage />} />
          <Route path="/b2b/portal" element={<B2bPortalPage />} />
          <Route path="/b2b/sandbox" element={<B2bSandboxPage />} />
          <Route path="/partner/arusmodal" element={<PartnerArusModalPage />} />
          <Route path="/ops/reconciliation" element={<OpsReconciliationPage />} />
          <Route path="/ops/observability" element={<OpsObservabilityPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FlopProvider>
  );
}

