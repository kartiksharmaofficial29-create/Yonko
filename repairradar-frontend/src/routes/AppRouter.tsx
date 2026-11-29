import * as React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { LandingPage } from '@/pages/public/LandingPage';

const LoginPage = React.lazy(() =>
  import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = React.lazy(() =>
  import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = React.lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = React.lazy(() =>
  import('@/pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);

const OperationsDashboardPage = React.lazy(() =>
  import('@/pages/app/OperationsDashboardPage').then((m) => ({
    default: m.OperationsDashboardPage,
  }))
);
const FaultReportsListPage = React.lazy(() =>
  import('@/pages/app/FaultReportsListPage').then((m) => ({
    default: m.FaultReportsListPage,
  }))
);
const NewFaultReportPage = React.lazy(() =>
  import('@/pages/app/NewFaultReportPage').then((m) => ({
    default: m.NewFaultReportPage,
  }))
);
const TicketsListPage = React.lazy(() =>
  import('@/pages/app/TicketsListPage').then((m) => ({ default: m.TicketsListPage }))
);
const TicketDetailPage = React.lazy(() =>
  import('@/pages/app/TicketDetailPage').then((m) => ({ default: m.TicketDetailPage }))
);
const MachinesPage = React.lazy(() =>
  import('@/pages/app/MachinesPage').then((m) => ({ default: m.MachinesPage }))
);
const TechniciansPage = React.lazy(() =>
  import('@/pages/app/TechniciansPage').then((m) => ({ default: m.TechniciansPage }))
);
const KnowledgeBasePage = React.lazy(() =>
  import('@/pages/app/KnowledgeBasePage').then((m) => ({ default: m.KnowledgeBasePage }))
);
const AnalyticsPage = React.lazy(() =>
  import('@/pages/app/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const SupervisorActivityPage = React.lazy(() =>
  import('@/pages/app/SupervisorActivityPage').then((m) => ({
    default: m.SupervisorActivityPage,
  }))
);
const ProfilePage = React.lazy(() =>
  import('@/pages/app/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const NotFoundPage = React.lazy(() =>
  import('@/pages/public/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const PrivacyPolicyPage = React.lazy(() =>
  import('@/pages/public/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = React.lazy(() =>
  import('@/pages/public/TermsPage').then((m) => ({ default: m.TermsPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-[60vh] p-6">
      <PageSkeleton />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <React.Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Product & Authentication Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Authenticated Operations Console */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<OperationsDashboardPage />} />
              <Route path="/tickets" element={<TicketsListPage />} />
              <Route path="/tickets/:id" element={<TicketDetailPage />} />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route path="/profile" element={<ProfilePage />} />

              {/* Supervisor & Admin Only */}
              <Route element={<ProtectedRoute allowedRoles={['supervisor', 'admin']} />}>
                <Route path="/reports" element={<FaultReportsListPage />} />
                <Route path="/reports/new" element={<NewFaultReportPage />} />
                <Route path="/machines" element={<MachinesPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
              </Route>

              {/* Admin Only */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/technicians" element={<TechniciansPage />} />
                <Route path="/supervisor-activity" element={<SupervisorActivityPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </React.Suspense>
    </BrowserRouter>
  );
}
