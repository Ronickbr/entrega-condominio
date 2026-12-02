import { Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { LoadingProvider } from './components/LoadingOverlay';

const LoginPage = lazy(() => import('./pages/LoginPage').then(module => ({ default: module.LoginPage })));
const PortariaPage = lazy(() => import('./pages/PortariaPage').then(module => ({ default: module.PortariaPage })));
const EncomendasPage = lazy(() => import('./pages/EncomendasPage').then(module => ({ default: module.EncomendasPage })));
const MoradoresPage = lazy(() => import('./pages/MoradoresPage').then(module => ({ default: module.MoradoresPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(module => ({ default: module.DashboardPage })));
const PerfilPage = lazy(() => import('./pages/PerfilPage').then(module => ({ default: module.PerfilPage })));
const MinhasEncomendasPage = lazy(() => import('./pages/MinhasEncomendasPage').then(module => ({ default: module.MinhasEncomendasPage })));

function PageLoading() {
  return <div className="flex items-center justify-center min-h-[240px]" role="status" aria-label="Carregando página"><span className="spinner-lg" /></div>;
}

function PrivateRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { isAuthenticated, usuario, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner-lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && usuario && !allowedRoles.includes(usuario.papel)) {
    // Redirecionar baseado no papel do usuário
    if (usuario.papel === 'MORADOR') {
      return <Navigate to="/minhas-encomendas" replace />;
    }
    return <Navigate to="/portaria" replace />;
  }

  return <>{children}</>;
}

function App() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner-lg" />
      </div>
    );
  }

  return (
    <ToastProvider>
      <LoadingProvider>
        <Routes>
          <Route path="/login" element={<Suspense fallback={<PageLoading />}><LoginPage /></Suspense>} />
          <Route
            path="/*"
            element={
              <PrivateRoute>
                <Layout>
                  <Suspense fallback={<PageLoading />}><Routes>
                    <Route path="/portaria" element={<PrivateRoute allowedRoles={['PORTARIA', 'SINDICO', 'ADMIN']}><PortariaPage /></PrivateRoute>} />
                    <Route path="/encomendas" element={<PrivateRoute allowedRoles={['PORTARIA', 'SINDICO', 'ADMIN']}><EncomendasPage /></PrivateRoute>} />
                    <Route path="/minhas-encomendas" element={<PrivateRoute allowedRoles={['MORADOR']}><MinhasEncomendasPage /></PrivateRoute>} />
                    <Route path="/moradores" element={<PrivateRoute allowedRoles={['SINDICO', 'ADMIN']}><MoradoresPage /></PrivateRoute>} />
                    <Route path="/dashboard" element={<PrivateRoute allowedRoles={['SINDICO', 'ADMIN']}><DashboardPage /></PrivateRoute>} />
                    <Route path="/perfil" element={<PerfilPage />} />
                    <Route path="/" element={<HomeRedirect />} />
                    {/* Redirect para moradores */}
                    <Route path="/morador" element={<Navigate to="/minhas-encomendas" replace />} />
                  </Routes></Suspense>
                </Layout>
              </PrivateRoute>
            }
          />
        </Routes>
      </LoadingProvider>
    </ToastProvider>
  );
}

function HomeRedirect() {
  const { usuario } = useAuth();
  return <Navigate to={usuario?.papel === 'MORADOR' ? '/minhas-encomendas' : '/portaria'} replace />;
}

export default App;
