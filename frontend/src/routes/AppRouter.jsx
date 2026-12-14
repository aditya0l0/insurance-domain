import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import HealthStatusPage from '../pages/HealthStatusPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HealthStatusPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
