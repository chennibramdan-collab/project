import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider, useAuth } from './lib/auth';
import { AuthPage } from './components/AuthPage';
import { VerifyPage } from './components/VerifyPage';
import { AppLayout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ParticulierDashboard } from './dashboards/ParticulierDashboard';
import { TechnicienDashboard, IngenieurDashboard } from './dashboards/TechnicalDashboard';
import { GestionnaireDashboard, EntrepriseDashboard } from './dashboards/OrgEnterpriseDashboard';
import { AdminDashboard, ProfilePage } from './dashboards/AdminDashboard';
import { AIAnalysisPage } from './dashboards/AIAnalysisPage';
import './style.css';
import './auth.css';
import './report.css';

function AppContent() {
  const { session, profile, loading } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [page, setPage] = useState('dashboard');

  const verifyPath = window.location.pathname.match(/^\/verify\/([a-f0-9]{16,})$/i);
  if (verifyPath) {
    return <ErrorBoundary><VerifyPage token={verifyPath[1]} /></ErrorBoundary>;
  }

  if (loading) {
    return <div className="loading-screen"><span className="spinner" /></div>;
  }

  if (!session || !profile) {
    return <AuthPage mode={authMode} setMode={setAuthMode} />;
  }

  if (!profile.active) {
    return (
      <div className="auth-page" dir={profile.language === 'ar' ? 'rtl' : 'ltr'}>
        <div className="auth-bg" />
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h2 style={{ color: '#cf5c5c', fontSize: '18px' }}>{profile.language === 'ar' ? 'حسابك غير مفعّل' : 'Compte désactivé'}</h2>
          <p style={{ color: '#8291a1', fontSize: '13px', marginTop: '10px' }}>{profile.language === 'ar' ? 'يرجى الاتصال بمدير النظام' : 'Contactez l\'administrateur'}</p>
        </div>
      </div>
    );
  }

  if (page === 'profile') {
    return <AppLayout page="profile" setPage={setPage}><ProfilePage /></AppLayout>;
  }

  if (page === 'ai') {
    return <AppLayout page="ai" setPage={setPage}><AIAnalysisPage /></AppLayout>;
  }

  const renderDashboard = () => {
    switch (profile.role) {
      case 'particulier': return <ParticulierDashboard page={page} />;
      case 'technicien': return <TechnicienDashboard page={page} />;
      case 'ingenieur': return <IngenieurDashboard page={page} />;
      case 'gestionnaire': return <GestionnaireDashboard page={page} />;
      case 'entreprise': return <EntrepriseDashboard page={page} />;
      case 'admin': return <AdminDashboard page={page} />;
      default: return <ParticulierDashboard page={page} />;
    }
  };

  return <AppLayout page={page} setPage={setPage}>{renderDashboard()}</AppLayout>;
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}

const rootEl = document.getElementById('root')!;
if (!rootEl.hasChildNodes()) {
  createRoot(rootEl).render(<App />);
}
