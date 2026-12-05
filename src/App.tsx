import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { ToastProvider } from '@/components/ToastProvider';
import { AuthGuard, GuestGuard } from '@/components/AuthGuard';
import { AppLayout } from '@/components/AppLayout';
import { AuthPage } from '@/pages/AuthPage';
import { Dashboard } from '@/pages/Dashboard';
import { Library } from '@/pages/Library';
import { LearningUnitForm } from '@/pages/LearningUnitForm';
import { LearningUnitView } from '@/pages/LearningUnitView';
import { RevisionSession } from '@/pages/RevisionSession';
import { Analytics } from '@/pages/Analytics';
import { Settings } from '@/pages/Settings';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Guest-only routes */}
            <Route element={<GuestGuard />}>
              <Route path="/auth" element={<AuthPage />} />
            </Route>

            {/* Protected routes */}
            <Route element={<AuthGuard />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/library" element={<Library />} />
                <Route path="/library/new" element={<LearningUnitForm />} />
                <Route path="/library/:id" element={<LearningUnitView />} />
                <Route path="/library/:id/edit" element={<LearningUnitForm />} />
                <Route path="/session" element={<RevisionSession />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
