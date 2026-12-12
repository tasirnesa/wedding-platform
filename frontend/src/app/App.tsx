import { Navigate, Route, Routes } from 'react-router-dom';
import { CreateInvitationPage } from '../surfaces/customer-dashboard/CreateInvitationPage';
import { HomePage } from '../surfaces/public-site/HomePage';
import { InvitationPage } from '../surfaces/invitation-renderer/InvitationPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/create" element={<CreateInvitationPage />} />
      <Route path="/i/:organizationSlug/:weddingSlug" element={<InvitationPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
