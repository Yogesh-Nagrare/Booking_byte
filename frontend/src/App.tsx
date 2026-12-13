import { CheckInPage } from './pages/CheckInPage';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { AdminRoute, ProtectedRoute } from './features/auth/ProtectedRoute';
import { AdminPage } from './pages/AdminPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/events" element={<EventsPage />} />
          <Route path="/bookings" element={<MyBookingsPage />} />
          <Route element={<AdminRoute />}>
            <Route path="/checkin" element={<CheckInPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/events" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}