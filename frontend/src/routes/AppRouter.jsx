import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import HealthStatusPage from '../pages/HealthStatusPage';
import LoginPage from '../pages/LoginPage';
import RecoverPasswordPage from '../pages/RecoverPasswordPage';
import UnauthorizedPage from '../pages/UnauthorizedPage';
import ChangePasswordPage from '../pages/ChangePasswordPage';
import AdminLayout from '../layouts/AdminLayout';
import AgentLayout from '../layouts/AgentLayout';
import UserLayout from '../layouts/UserLayout';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import AgentDashboardPage from '../pages/AgentDashboardPage';
import UserDashboardPage from '../pages/UserDashboardPage';
import AdminBranchesPage from '../pages/admin/AdminBranchesPage';
import AdminWingsPage from '../pages/admin/AdminWingsPage';
import AdminTdsPage from '../pages/admin/AdminTdsPage';
import AdminPlansPage from '../pages/admin/AdminPlansPage';
import AdminCompanyPage from '../pages/admin/AdminCompanyPage';

export function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<HealthStatusPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/recover-password" element={<RecoverPasswordPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Admin Portal (ROLE_ADMIN) */}
      <Route element={<ProtectedRoute requiredRole="ROLE_ADMIN" />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="branches" element={<AdminBranchesPage />} />
          <Route path="wings" element={<AdminWingsPage />} />
          <Route path="tds" element={<AdminTdsPage />} />
          <Route path="plans" element={<AdminPlansPage />} />
          <Route path="company" element={<AdminCompanyPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      {/* Agent / IBO Portal (ROLE_AGENT) */}
      <Route element={<ProtectedRoute requiredRole="ROLE_AGENT" />}>
        <Route path="/agent" element={<AgentLayout />}>
          <Route index element={<AgentDashboardPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route path="*" element={<Navigate to="/agent" replace />} />
        </Route>
      </Route>

      {/* Policyholder Portal (ROLE_USER) */}
      <Route element={<ProtectedRoute requiredRole="ROLE_USER" />}>
        <Route path="/user" element={<UserLayout />}>
          <Route index element={<UserDashboardPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route path="*" element={<Navigate to="/user" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
