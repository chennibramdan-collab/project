import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Profile, Organization } from '../lib/supabase';
import { PageHeader, StatCard, Card, Modal } from '../components/Layout';
import { Building2, Users, FileText, Settings, Plus, CheckCircle2, XCircle, Shield } from 'lucide-react';

export function AdminDashboard({ page }: { page: string }) {
  const { profile, lang } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [showRole, setShowRole] = useState<Profile | null>(null);
  const [selectedRole, setSelectedRole] = useState('');
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    const [{ data: u }, { data: o }, { data: a }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('organizations').select('*').order('created_at', { ascending: false }),
      supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    setUsers(u as Profile[] || []);
    setOrgs(o as Organization[] || []);
    setAuditLogs(a || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggleActive(user: Profile, active: boolean) {
    const { error } = await supabase.rpc('toggle_user_active', { p_user_id: user.id, p_active: active });
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setToast(t('saveSuccess', lang)); load();
  }

  async function changeRole(e: React.FormEvent) {
    e.preventDefault();
    if (!showRole || !selectedRole) return;
    const { error } = await supabase.rpc('set_user_role', { p_user_id: showRole.id, p_role: selectedRole });
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setShowRole(null); setSelectedRole('');
    setToast(t('saveSuccess', lang)); load();
  }

  if (page === 'dashboard') {
    const activeCount = users.filter(u => u.active).length;
    return (
      <>
        <PageHeader title={`${t('welcome', lang)} ${profile?.full_name || ''}`} subtitle={t('overview', lang)} />
        <div className="stats-grid">
          <StatCard icon={Users} label={t('users', lang)} value={users.length} tone="blue" />
          <StatCard icon={Building2} label={t('organizations', lang)} value={orgs.length} tone="purple" />
          <StatCard icon={CheckCircle2} label={t('activate', lang)} value={activeCount} tone="green" />
          <StatCard icon={XCircle} label={t('deactivate', lang)} value={users.length - activeCount} tone="orange" />
        </div>
        <Card>
          <div className="panel-head"><div><h3>{t('users', lang)}</h3></div></div>
          {users.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table admin-table">
              <thead><tr><th>{t('name', lang)}</th><th>{t('email', lang)}</th><th>{t('role', lang)}</th><th>{t('status', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{users.slice(0, 8).map(u => <tr key={u.id}>
                <td>{u.full_name || '—'}</td><td>{u.email}</td>
                <td><span className={`role-badge ${u.role}`}>{t('role_' + u.role, lang)}</span></td>
                <td>{u.active ? <span className="status green"><i />{t('activate', lang)}</span> : <span className="status red"><i />{t('deactivate', lang)}</span>}</td>
                <td>
                  <button className="row-action" onClick={() => { setShowRole(u); setSelectedRole(u.role); }}>{t('assignRole', lang)}</button>
                  <button className="row-action" onClick={() => toggleActive(u, !u.active)}>{u.active ? t('deactivate', lang) : t('activate', lang)}</button>
                </td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {showRole && <Modal title={t('assignRole', lang)} onClose={() => setShowRole(null)}>
          <form onSubmit={changeRole} className="form-grid">
            <p style={{ fontSize: '12px', color: '#526a81' }}>{showRole.email}</p>
            <label className="form-label">{t('role', lang)}
              <select className="form-select" value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
                <option value="particulier">{t('role_particulier', lang)}</option>
                <option value="technicien">{t('role_technicien', lang)}</option>
                <option value="ingenieur">{t('role_ingenieur', lang)}</option>
                <option value="gestionnaire">{t('role_gestionnaire', lang)}</option>
                <option value="entreprise">{t('role_entreprise', lang)}</option>
                <option value="admin">{t('role_admin', lang)}</option>
              </select>
            </label>
            <div className="modal-actions"><button type="submit" className="primary-btn">{t('save', lang)}</button></div>
          </form>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'users') {
    return (
      <>
        <PageHeader title={t('manageUsers', lang)} />
        <Card>
          {users.length === 0 ? <div className="empty-state"><Users size={48} /><p>{t('none', lang)}</p></div> : (
            <table className="data-table admin-table">
              <thead><tr><th>{t('name', lang)}</th><th>{t('email', lang)}</th><th>{t('role', lang)}</th><th>{t('status', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{users.map(u => <tr key={u.id}>
                <td>{u.full_name || '—'}</td><td>{u.email}</td>
                <td><span className={`role-badge ${u.role}`}>{t('role_' + u.role, lang)}</span></td>
                <td>{u.active ? <span className="status green"><i />{t('activate', lang)}</span> : <span className="status red"><i />{t('deactivate', lang)}</span>}</td>
                <td>
                  <button className="row-action" onClick={() => { setShowRole(u); setSelectedRole(u.role); }}>{t('assignRole', lang)}</button>
                  <button className="row-action" onClick={() => toggleActive(u, !u.active)}>{u.active ? t('deactivate', lang) : t('activate', lang)}</button>
                </td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {showRole && <Modal title={t('assignRole', lang)} onClose={() => setShowRole(null)}>
          <form onSubmit={changeRole} className="form-grid">
            <p style={{ fontSize: '12px', color: '#526a81' }}>{showRole.email}</p>
            <label className="form-label">{t('role', lang)}
              <select className="form-select" value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
                <option value="particulier">{t('role_particulier', lang)}</option>
                <option value="technicien">{t('role_technicien', lang)}</option>
                <option value="ingenieur">{t('role_ingenieur', lang)}</option>
                <option value="gestionnaire">{t('role_gestionnaire', lang)}</option>
                <option value="entreprise">{t('role_entreprise', lang)}</option>
                <option value="admin">{t('role_admin', lang)}</option>
              </select>
            </label>
            <div className="modal-actions"><button type="submit" className="primary-btn">{t('save', lang)}</button></div>
          </form>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'organizations') {
    return (
      <>
        <PageHeader title={t('organizations', lang)} />
        <Card>
          {orgs.length === 0 ? <div className="empty-state"><Building2 size={48} /><p>{t('none', lang)}</p></div> : (
            <table className="data-table admin-table">
              <thead><tr><th>{t('name', lang)}</th><th>{t('type', lang)}</th><th>{t('address', lang)}</th></tr></thead>
              <tbody>{orgs.map(o => <tr key={o.id}><td>{o.name}</td><td>{o.type}</td><td>{o.address || '—'}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
      </>
    );
  }

  if (page === 'auditLog') {
    return (
      <>
        <PageHeader title={t('auditLog', lang)} />
        <Card>
          {auditLogs.length === 0 ? <div className="empty-state"><FileText size={48} /><p>{t('none', lang)}</p></div> : (
            <table className="data-table admin-table">
              <thead><tr><th>{t('date', lang)}</th><th>{t('actions', lang)}</th><th>{t('type', lang)}</th></tr></thead>
              <tbody>{auditLogs.map(a => <tr key={a.id}>
                <td>{new Date(a.created_at).toLocaleString()}</td><td>{a.action}</td><td>{a.entity_type}</td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
      </>
    );
  }

  if (page === 'settings') {
    return (
      <>
        <PageHeader title={t('settings', lang)} />
        <div className="profile-grid">
          <div className="profile-section">
            <h3>{lang === 'ar' ? 'إعدادات عامة' : 'Paramètres généraux'}</h3>
            <p style={{ fontSize: '12px', color: '#8291a1' }}>{lang === 'ar' ? 'إعدادات النظام العامة' : 'Paramètres système'}</p>
          </div>
          <div className="profile-section">
            <h3>{lang === 'ar' ? 'تصنيفات العيوب' : 'Catégories de défauts'}</h3>
            <p style={{ fontSize: '12px', color: '#8291a1' }}>{lang === 'ar' ? 'إدارة تصنيفات العيوب' : 'Gérer les catégories'}</p>
          </div>
        </div>
      </>
    );
  }

  return null;
}

export function ProfilePage() {
  const { profile, lang, refreshProfile } = useAuth();
  const [form, setForm] = useState({ full_name: profile?.full_name || '', phone: profile?.phone || '' });
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [toast, setToast] = useState('');

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('profiles').update({
      full_name: form.full_name, phone: form.phone, updated_at: new Date().toISOString(),
    }).eq('id', profile!.id);
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setToast(t('saveSuccess', lang)); refreshProfile();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: newPw });
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setToast(t('saveSuccess', lang)); setCurrentPw(''); setNewPw('');
  }

  if (!profile) return null;

  return (
    <>
      <PageHeader title={t('profile', lang)} />
      <div className="profile-grid">
        <div className="profile-section">
          <h3>{t('editProfile', lang)}</h3>
          <form onSubmit={saveProfile} className="form-grid">
            <label className="form-label">{t('fullName', lang)}<input className="form-input" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label>
            <label className="form-label">{t('email', lang)}<input className="form-input" value={profile.email} disabled /></label>
            <label className="form-label">{t('phone', lang)}<input className="form-input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="form-label">{t('role', lang)}<input className="form-input" value={t('role_' + profile.role, lang)} disabled /></label>
            <button type="submit" className="primary-btn">{t('save', lang)}</button>
          </form>
        </div>
        <div className="profile-section">
          <h3>{t('changePassword', lang)}</h3>
          <form onSubmit={changePassword} className="form-grid">
            <label className="form-label">{t('newPassword', lang)}<input className="form-input" type="password" required minLength={6} value={newPw} onChange={e => setNewPw(e.target.value)} /></label>
            <button type="submit" className="primary-btn">{t('save', lang)}</button>
          </form>
        </div>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
