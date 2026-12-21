import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminConsolePage } from '../surfaces/admin-console/AdminConsolePage';
import { LoginPage } from '../surfaces/auth/LoginPage';
import { RegisterPage } from '../surfaces/auth/RegisterPage';
import { ScanPage } from '../surfaces/checkin/ScanPage';
import { CreateInvitationPage } from '../surfaces/customer-dashboard/CreateInvitationPage';
import { DashboardPage } from '../surfaces/customer-dashboard/DashboardPage';
import { GuestWorkspacePage } from '../surfaces/customer-dashboard/GuestWorkspacePage';
import { InvitationPage } from '../surfaces/invitation-renderer/InvitationPage';
import { HomePage } from '../surfaces/public-site/HomePage';
import { RequireAuth, RequirePlatformRole } from './RouteGuards';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage mode="register" />} />
      <Route path="/setup-admin" element={<RegisterPage mode="setup-admin" />} />
      <Route path="/i/:organizationSlug/:weddingSlug" element={<InvitationPage />} />
      <Route path="/scan" element={<ScanPage />} />
      <Route path="/scan/:code" element={<ScanPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/:section" element={<DashboardPage />} />
        <Route path="/create" element={<CreateInvitationPage />} />
        <Route path="/edit/:organizationSlug/:weddingSlug" element={<CreateInvitationPage />} />
        <Route path="/guests" element={<GuestWorkspacePage />} />
        <Route path="/guests/:organizationSlug/:weddingSlug" element={<GuestWorkspacePage />} />
      </Route>

      <Route element={<RequirePlatformRole allowed={['admin', 'operator']} />}>
        <Route path="/admin" element={<AdminConsolePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
