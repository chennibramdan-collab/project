import { useState, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import { t, roleOptions } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import type { Role } from '../lib/supabase';
import { ScanLine, LogIn, UserPlus, AlertCircle } from 'lucide-react';

export function AuthPage({ mode, setMode }: { mode: 'login' | 'register'; setMode: (m: 'login' | 'register') => void }) {
  const { signIn, signUp, lang, setLang } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Role>('particulier');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    if (mode === 'login') {
      const { error } = await signIn(email, password);
      if (error) setError(t('loginError', lang));
    } else {
      const { error } = await signUp(email, password, fullName, role, lang);
      if (error) setError(error);
      else { setMode('login'); setError(''); setPassword(''); }
    }
    setLoading(false);
  }

  return (
    <div className="auth-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="auth-bg" />
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo"><ScanLine size={32} /></div>
          <h1>Bina<span>Scan</span></h1>
          <p>{t('tagline', lang)}</p>
        </div>

        <div className="auth-lang-toggle">
          <button className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>العربية</button>
          <button className={lang === 'fr' ? 'active' : ''} onClick={() => setLang('fr')}>Français</button>
        </div>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>
            <LogIn size={16} /> {t('login', lang)}
          </button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>
            <UserPlus size={16} /> {t('register', lang)}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <label className="auth-field">
              <span>{t('fullName', lang)}</span>
              <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)} placeholder={lang === 'ar' ? 'اسمك الكامل' : 'Votre nom'} />
            </label>
          )}
          <label className="auth-field">
            <span>{t('email', lang)}</span>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" />
          </label>
          <label className="auth-field">
            <span>{t('password', lang)}</span>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" minLength={6} />
          </label>
          {mode === 'register' && (
            <label className="auth-field">
              <span>{t('role', lang)}</span>
              <select value={role} onChange={e => setRole(e.target.value as Role)}>
                {roleOptions.map(r => <option key={r.value} value={r.value}>{t(r.labelKey, lang)}</option>)}
              </select>
            </label>
          )}

          {error && <div className="auth-error"><AlertCircle size={16} /> {error}</div>}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? <span className="spinner" /> : mode === 'login' ? t('signIn', lang) : t('signUp', lang)}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'login' ? (
            <p>{t('noAccount', lang)} <button onClick={() => setMode('register')}>{t('createAccount', lang)}</button></p>
          ) : (
            <p>{t('haveAccount', lang)} <button onClick={() => setMode('login')}>{t('login', lang)}</button></p>
          )}
        </div>
      </div>
    </div>
  );
}
