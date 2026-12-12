import { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import type { Role } from '../lib/supabase';
import { supabase } from '../lib/supabase';
import { LayoutDashboard, Building2, ScanLine, FileText, ClipboardList, Settings, Search, Bell, ChevronLeft, Menu, X, LogOut, User as UserIcon, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface NavItem { id: string; labelKey: string; icon: any; }

const navByRole: Record<string, NavItem[]> = {
  particulier: [
    { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
    { id: 'buildings', labelKey: 'buildings', icon: Building2 },
    { id: 'defects', labelKey: 'defects', icon: ClipboardList },
    { id: 'ai', labelKey: 'aiAnalysis', icon: Sparkles },
    { id: 'reports', labelKey: 'reports', icon: FileText },
  ],
  technicien: [
    { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
    { id: 'missions', labelKey: 'missions', icon: ClipboardList },
    { id: 'defects', labelKey: 'defects', icon: ScanLine },
    { id: 'ai', labelKey: 'aiAnalysis', icon: Sparkles },
    { id: 'reports', labelKey: 'reports', icon: FileText },
  ],
  ingenieur: [
    { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
    { id: 'missions', labelKey: 'missions', icon: ClipboardList },
    { id: 'reports', labelKey: 'reports', icon: FileText },
    { id: 'ai', labelKey: 'aiAnalysis', icon: Sparkles },
    { id: 'analytics', labelKey: 'analytics', icon: ScanLine },
  ],
  gestionnaire: [
    { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
    { id: 'buildings', labelKey: 'buildings', icon: Building2 },
    { id: 'defects', labelKey: 'defects', icon: ClipboardList },
    { id: 'inspections', labelKey: 'inspections', icon: ScanLine },
    { id: 'ai', labelKey: 'aiAnalysis', icon: Sparkles },
    { id: 'reports', labelKey: 'reports', icon: FileText },
  ],
  entreprise: [
    { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
    { id: 'corrections', labelKey: 'corrections', icon: ClipboardList },
    { id: 'defects', labelKey: 'defects', icon: ScanLine },
    { id: 'ai', labelKey: 'aiAnalysis', icon: Sparkles },
  ],
  admin: [
    { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
    { id: 'users', labelKey: 'users', icon: UserIcon },
    { id: 'organizations', labelKey: 'organizations', icon: Building2 },
    { id: 'auditLog', labelKey: 'auditLog', icon: FileText },
    { id: 'ai', labelKey: 'aiAnalysis', icon: Sparkles },
    { id: 'settings', labelKey: 'settings', icon: Settings },
  ],
};

export function AppLayout({ page, setPage, children }: { page: string; setPage: (p: string) => void; children: ReactNode }) {
  const { profile, signOut, lang, setLang } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  if (!profile) return null;
  const navItems = navByRole[profile.role] || navByRole.particulier;
  const go = (id: string) => { setPage(id); setMobileOpen(false); };

  return (
    <div className="app-shell" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><ScanLine size={23} /></div>
          <div>
            <strong>Bina<span>Scan</span></strong>
            <small>{t('tagline', lang)}</small>
          </div>
          <button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <div className="nav-caption">{t('dashboard', lang)}</div>
        <nav>
          {navItems.map(n => (
            <button key={n.id} className={`nav-item ${page === n.id ? 'active' : ''}`} onClick={() => go(n.id)}>
              <n.icon size={19} /><span>{t(n.labelKey, lang)}</span>
            </button>
          ))}
        </nav>
        <div className="side-card">
          <div className="side-card-icon"><ShieldCheck size={19} /></div>
          <strong>{lang === 'ar' ? 'تنبيه' : 'Avertissement'}</strong>
          <p>{lang === 'ar' ? 'النتائج إرشادية ولا تغني عن رأي المهندس.' : "Les résultats sont indicatifs."}</p>
        </div>
        <button className="nav-item" onClick={() => go('profile')}>
          <UserIcon size={19} /><span>{t('profile', lang)}</span>
        </button>
        <button className="nav-item" onClick={() => signOut()}>
          <LogOut size={19} /><span>{t('logout', lang)}</span>
        </button>
        <div className="profile">
          <div className="avatar">{profile.full_name?.[0]?.toUpperCase() || '?'}</div>
          <div>
            <strong>{profile.full_name || profile.email}</strong>
            <small>{t('role_' + profile.role, lang)}</small>
          </div>
        </div>
      </aside>
      {mobileOpen && <div className="overlay" onClick={() => setMobileOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumb">{t('dashboard', lang)} <ChevronLeft size={14} /> <b>{t(page, lang)}</b></div>
          <div className="top-actions">
            <button className="lang-toggle" onClick={() => setLang(lang === 'ar' ? 'fr' : 'ar')}>{lang === 'ar' ? 'FR' : 'ع'}</button>
            <div className="avatar top-avatar">{profile.full_name?.[0]?.toUpperCase() || '?'}</div>
          </div>
        </header>
        <div className="content">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="page-title-row">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}

export function StatCard({ icon: Icon, label, value, note, tone }: { icon: any; label: string; value: any; note?: string; tone: string }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={20} /></div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        {note && <small>{note}</small>}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls = status === 'high' || status === 'critical' || status === 'rejected' || status === 'cancelled' ? 'red'
    : status === 'medium' || status === 'monitoring' || status === 'under_review' || status === 'pending_review' || status === 'in_progress' || status === 'assigned' || status === 'pending' ? 'orange'
    : 'green';
  return <span className={`status ${cls}`}><i></i>{status}</span>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div><h3>{title}</h3></div>
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" />;
}

export function useToast() {
  const [toast, setToast] = useState('');
  const notify = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };
  return { toast, notify };
}

export function Toast({ toast }: { toast: string }) {
  if (!toast) return null;
  return <div className="toast">{toast}</div>;
}
