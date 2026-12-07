import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { IS_ADMIN_APP } from '@/config/appTarget';
import { ProtectedRoute } from './ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { PageSkeleton } from '@/components/common/LoadingSkeleton';
import { LandingPage } from '@/pages/public/LandingPage';

const AdminOnboardingPage = React.lazy(() =>
  import('@/pages/auth/AdminOnboardingPage').then((m) => ({ default: m.AdminOnboardingPage }))
);
const CompleteGoogleProfilePage = React.lazy(() =>
  import('@/pages/auth/CompleteGoogleProfilePage').then((m) => ({
    default: m.CompleteGoogleProfilePage,
  }))
);
const GoogleCallbackPage = React.lazy(() =>
  import('@/pages/auth/GoogleCallbackPage').then((m) => ({ default: m.GoogleCallbackPage }))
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
const StaffManagementPage = React.lazy(() =>
  import('@/pages/app/StaffManagementPage').then((m) => ({ default: m.StaffManagementPage }))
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
          {/* Shared WAPOL Landing & Transition Login Parent */}
          <Route path="/" element={<LandingPage />}>
            <Route index element={null} />
            <Route path="login" element={null} />
          </Route>
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/terms-and-conditions" element={<Navigate to="/terms" replace />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Admin App ONLY: Company-first registration & Admin signup */}
          {IS_ADMIN_APP ? (
            <>
              <Route path="/onboarding" element={<AdminOnboardingPage />} />
              <Route path="/onboarding/complete-profile" element={<CompleteGoogleProfilePage />} />
              <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
              <Route path="/register" element={<Navigate to="/onboarding" replace />} />
            </>
          ) : (
            /* Field App: login-only, no self-signup or company registration */
            <>
              <Route path="/register" element={<Navigate to="/login" replace />} />
              <Route path="/onboarding" element={<Navigate to="/login" replace />} />
            </>
          )}

          {/* Authenticated Operations Console */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<OperationsDashboardPage />} />
              <Route path="/tickets" element={<TicketsListPage />} />
              <Route path="/tickets/:id" element={<TicketDetailPage />} />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route path="/profile" element={<ProfilePage />} />

              {IS_ADMIN_APP ? (
                /* Admin App Routes (Company Admin Only) */
                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                  <Route path="/staff" element={<StaffManagementPage />} />
                  <Route path="/technicians" element={<TechniciansPage />} />
                  <Route path="/supervisor-activity" element={<SupervisorActivityPage />} />
                  <Route path="/reports" element={<FaultReportsListPage />} />
                  <Route path="/reports/new" element={<NewFaultReportPage />} />
                  <Route path="/machines" element={<MachinesPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                </Route>
              ) : (
                /* Field App Routes (Supervisor & Technician Only) */
                <Route element={<ProtectedRoute allowedRoles={['supervisor']} />}>
                  <Route path="/technicians" element={<TechniciansPage />} />
                  <Route path="/reports" element={<FaultReportsListPage />} />
                  <Route path="/reports/new" element={<NewFaultReportPage />} />
                  <Route path="/machines" element={<MachinesPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                </Route>
              )}
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </React.Suspense>
    </BrowserRouter>
  );
}
