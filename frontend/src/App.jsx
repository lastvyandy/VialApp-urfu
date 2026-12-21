import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import MainLayout from './layouts/MainLayout';
import NotFoundPage from './pages/NotFoundPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HomePage from './pages/HomePage';
import StudyPage from './pages/StudyPage';
import ExamsListPage from './pages/ExamsListPage';
import ExamPage from './pages/ExamPage';
import HistoryPage from './pages/HistoryPage';
import ProgressPage from './pages/ProgressPage';
import HistoryDetailPage from './pages/HistoryDetailPage';
import GlossaryPage from './pages/GlossaryPage';
import ProfilePage from './pages/ProfilePage';
import SubscriptionPage from './pages/SubscriptionPage';
import AdminPage from './pages/AdminPage';

function SessionError({ message }) {
  const { tr } = useLanguage();
  return (
    <div role="alert" className="mx-auto mt-8 max-w-xl rounded-2xl bg-red-50 p-6 text-center text-sm font-bold text-red-600">
      <p>{tr('No se pudo conectar con el servidor.', 'Unable to connect to the server.')}</p>
      <p className="mt-2 text-xs">{message}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-4 rounded-xl bg-[#2457D6] px-4 py-2 text-white"
      >
        {tr('Reintentar', 'Retry')}
      </button>
    </div>
  );
}

function PrivateRoute({ children, adminOnly = false }) {
  const { user, loading, sessionError } = useAuth();
  const { tr } = useLanguage();
  if (loading) {
    return (
      <div className="p-8 text-center text-sm font-bold">
        {tr('Cargando sesión...', 'Loading session...')}
      </div>
    );
  }
  if (sessionError) return <SessionError message={sessionError} />;
  if (user && adminOnly && !user.is_admin) return <Navigate to="/" replace />;
  return user ? children : <Navigate to="/login" replace />;
}

function HomeOrLanding() {
  const { user, loading, sessionError } = useAuth();
  const { tr } = useLanguage();
  if (loading) {
    return (
      <div className="p-8 text-center text-sm font-bold">
        {tr('Cargando...', 'Loading...')}
      </div>
    );
  }
  if (sessionError) return <SessionError message={sessionError} />;
  return user ? <HomePage /> : <LandingPage />;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route index element={<HomeOrLanding />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/glosario" element={<GlossaryPage />} />
              <Route path="/estudio" element={<PrivateRoute><StudyPage /></PrivateRoute>} />
              <Route path="/progreso" element={<PrivateRoute><ProgressPage /></PrivateRoute>} />
              <Route path="/historial/:resultId" element={<PrivateRoute><HistoryDetailPage /></PrivateRoute>} />
              <Route
                path="/examenes"
                element={
                  <PrivateRoute>
                    <ExamsListPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/test/:testId"
                element={
                  <PrivateRoute>
                    <ExamPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/historial"
                element={
                  <PrivateRoute>
                    <HistoryPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/perfil"
                element={
                  <PrivateRoute>
                    <ProfilePage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/planes"
                element={
                  <PrivateRoute>
                    <SubscriptionPage />
                  </PrivateRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <PrivateRoute adminOnly>
                    <AdminPage />
                  </PrivateRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
