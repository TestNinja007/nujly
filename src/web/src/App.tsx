import { useQuery } from '@tanstack/react-query';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ApiError, api } from './api/client';
import type { Session } from './api/types';
import { DemoBanner } from './components/DemoBanner';
import { Logo } from './components/Logo';
import { NotificationProvider } from './components/NotificationProvider';
import { SearchProvider } from './components/SearchProvider';
import { TopBar } from './components/TopBar';
import { SequencesPage } from './routes/SequencesPage';
import { AdminPage } from './routes/AdminPage';
import { AlarmsPage } from './routes/AlarmsPage';
import { FoldersPage } from './routes/FoldersPage';
import { LandingPage } from './routes/LandingPage';
import { LoginPage } from './routes/LoginPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { SettingsPage } from './routes/SettingsPage';
import { ForgotPasswordPage } from './routes/ForgotPasswordPage';
import { RegisterPage } from './routes/RegisterPage';
import { ResetPasswordPage } from './routes/ResetPasswordPage';
import { VerifyPage } from './routes/VerifyPage';
import { WizardPage } from './routes/WizardPage';
import { needsSignIn } from './lib/paths';

function useSession() {
  return useQuery({
    queryKey: ['session'],
    queryFn: () => api.get<Session>('/auth/me'),
    retry: (failureCount, error) =>
      // A signed-out visitor is an expected answer, not a failure to retry.
      error instanceof ApiError && error.status === 401 ? false : failureCount < 2,
  });
}

export function App() {
  const session = useSession();
  const location = useLocation();

  if (session.isLoading) {
    return (
      <div className="page app-splash" aria-busy="true" data-testid="app-loading">
        <div className="auth-lockup">
          <Logo size={44} />
          <p className="auth-wordmark">nudgely</p>
        </div>
        <p className="auth-tagline">Loading…</p>
      </div>
    );
  }

  if (!session.data) {
    // The front door. Everything else a signed-out visitor can reach is a
    // form, so this is the only page here that explains what the product is.
    if (location.pathname === '/') {
      return (
        <>
          <DemoBanner />
          <LandingPage />
        </>
      );
    }

    if (location.pathname === '/register') {
      return (
        <>
          <DemoBanner />
          <RegisterPage />
        </>
      );
    }

    if (location.pathname === '/forgot-password') {
      return (
        <>
          <DemoBanner />
          <ForgotPasswordPage />
        </>
      );
    }

    if (location.pathname === '/reset-password') {
      return (
        <>
          <DemoBanner />
          <ResetPasswordPage />
        </>
      );
    }

    if (location.pathname === '/verify') {
      return (
        <>
          <DemoBanner />
          <VerifyPage />
        </>
      );
    }

    if (location.pathname === '/login') {
      return (
        <>
          <DemoBanner />
          <LoginPage />
        </>
      );
    }

    // One of the app's own pages asks for sign-in; any other address says
    // it is not here, rather than asking for sign-in to see nothing.
    return needsSignIn(location.pathname) ? (
      <Navigate to="/login" replace />
    ) : (
      <>
        <DemoBanner />
        <NotFoundPage />
      </>
    );
  }

  return (
    <NotificationProvider>
      <SearchProvider userId={session.data.user.id}>
        <div className="app-shell">
          <DemoBanner />
          <TopBar session={session.data} />
          <Routes>
            <Route path="/" element={<Navigate to="/folders" replace />} />
            <Route path="/login" element={<Navigate to="/folders" replace />} />
            <Route path="/register" element={<Navigate to="/folders" replace />} />
            <Route path="/verify" element={<Navigate to="/folders" replace />} />
            <Route path="/forgot-password" element={<Navigate to="/folders" replace />} />
            <Route path="/reset-password" element={<Navigate to="/folders" replace />} />
            <Route path="/sequences" element={<SequencesPage />} />
            <Route path="/folders" element={<FoldersPage userId={session.data.user.id} />} />
            <Route path="/settings" element={<SettingsPage user={session.data.user} />} />
            {/* Only mounted for an administrator; the API answers 404 regardless. */}
            {session.data.user.role === 'admin' ? (
              <Route path="/admin" element={<AdminPage currentUserId={session.data.user.id} />} />
            ) : null}
            <Route path="/folders/:folderId" element={<AlarmsPage />} />
            <Route path="/folders/:folderId/alarms/new" element={<WizardPage mode="create" />} />
            <Route path="/alarms/:alarmId/edit" element={<WizardPage mode="edit" />} />
            <Route path="*" element={<Navigate to="/folders" replace />} />
          </Routes>
        </div>
      </SearchProvider>
    </NotificationProvider>
  );
}
