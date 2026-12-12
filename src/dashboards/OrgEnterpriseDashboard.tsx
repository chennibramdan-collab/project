import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Building, Defect, Inspection, Correction, Profile } from '../lib/supabase';
import { PageHeader, StatCard, Card, StatusBadge, Modal } from '../components/Layout';
import { ReportsPage } from '../components/ReportsPage';
import { Building2, ClipboardList, ScanLine, FileText, Plus, Activity, CheckCircle2, MapPin } from 'lucide-react';

export function GestionnaireDashboard({ page }: { page: string }) {
  const { profile, lang } = useAuth();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [defects, setDefects] = useState<Defect[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [techs, setTechs] = useState<Profile[]>([]);
  const [showAssign, setShowAssign] = useState<Defect | null>(null);
  const [assignForm, setAssignForm] = useState({ tech_id: '', scheduled_date: '' });
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    if (!profile?.organization_id) return;
    const [{ data: b }, { data: d }, { data: i }, { data: techsData }] = await Promise.all([
      supabase.from('buildings').select('*').eq('organization_id', profile.organization_id).order('created_at', { ascending: false }),
      supabase.from('defects').select('*').order('created_at', { ascending: false }).limit(20),
      supabase.from('inspections').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').in('role', ['technicien', 'ingenieur']).limit(20),
    ]);
    setBuildings(b as Building[] || []);
    setDefects(d as Defect[] || []);
    setInspections(i as Inspection[] || []);
    setTechs(techsData as Profile[] || []);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  async function assignInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!showAssign || !profile || !assignForm.tech_id) return;
    await supabase.from('inspections').insert({
      building_id: showAssign.building_id, defect_id: showAssign.id,
      assigned_to: assignForm.tech_id, assigned_by: profile.id,
      status: 'assigned', scheduled_date: assignForm.scheduled_date || null,
    });
    await supabase.from('defects').update({ status: 'assigned' }).eq('id', showAssign.id);
    setShowAssign(null); setAssignForm({ tech_id: '', scheduled_date: '' });
    setToast(t('saveSuccess', lang)); load();
  }

  if (page === 'dashboard') {
    return (
      <>
        <PageHeader title={`${t('welcome', lang)} ${profile?.full_name || ''}`} subtitle={t('overview', lang)} />
        <div className="stats-grid">
          <StatCard icon={Building2} label={t('buildings', lang)} value={buildings.length} tone="blue" />
          <StatCard icon={ClipboardList} label={t('defects', lang)} value={defects.length} tone="purple" />
          <StatCard icon={ScanLine} label={t('inspections', lang)} value={inspections.length} tone="orange" />
          <StatCard icon={Activity} label={t('in_progress', lang)} value={defects.filter(d => d.status === 'in_progress' || d.status === 'assigned').length} tone="green" />
        </div>
        <Card>
          <div className="panel-head"><div><h3>{t('recentDefects', lang)}</h3></div></div>
          {defects.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('defectType', lang)}</th><th>{t('priority', lang)}</th><th>{t('status', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{defects.map(d => <tr key={d.id}>
                <td>{d.type}</td><td><StatusBadge status={d.priority} /></td><td><StatusBadge status={d.status} /></td>
                <td><button className="row-action" onClick={() => { setShowAssign(d); setAssignForm({ tech_id: '', scheduled_date: '' }); }}>{t('assignInspection', lang)}</button></td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {showAssign && <Modal title={t('assignInspection', lang)} onClose={() => setShowAssign(null)}>
          <form onSubmit={assignInspection} className="form-grid">
            <label className="form-label">{lang === 'ar' ? 'الفني/المهندس' : 'Technicien/Ingénieur'} <span className="req">*</span>
              <select className="form-select" required value={assignForm.tech_id} onChange={e => setAssignForm({ ...assignForm, tech_id: e.target.value })}>
                <option value="">—</option>{techs.map(tch => <option key={tch.id} value={tch.id}>{tch.full_name || tch.email}</option>)}
              </select>
            </label>
            <label className="form-label">{t('scheduledDate', lang)}<input className="form-input" type="date" value={assignForm.scheduled_date} onChange={e => setAssignForm({ ...assignForm, scheduled_date: e.target.value })} /></label>
            <div className="modal-actions"><button type="submit" className="primary-btn">{t('save', lang)}</button></div>
          </form>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'buildings') {
    return (
      <>
        <PageHeader title={t('buildings', lang)} />
        {buildings.length === 0 ? <div className="empty-state"><Building2 size={48} /><p>{t('none', lang)}</p></div> : (
          <div className="building-grid">
            {buildings.map(b => (
              <div className="building-card" key={b.id}>
                <div className="building-card-top"><div className="building-icon"><Building2 size={22} /></div></div>
                <h3>{b.name}</h3><p><MapPin size={14} /> {b.city}</p>
                <div className="building-meta"><StatusBadge status={b.status} /></div>
              </div>
            ))}
          </div>
        )}
      </>
    );
  }

  if (page === 'reports') {
    return <ReportsPage />;
  }

  if (page === 'inspections') {
    return (
      <>
        <PageHeader title={t('inspections', lang)} />
        <Card>
          {inspections.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('status', lang)}</th><th>{t('scheduledDate', lang)}</th></tr></thead>
              <tbody>{inspections.map(i => <tr key={i.id}><td><StatusBadge status={i.status} /></td><td>{i.scheduled_date || '—'}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
      </>
    );
  }

  if (page === 'defects') {
    return (
      <>
        <PageHeader title={t('defects', lang)} />
        <Card>
          {defects.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('defectType', lang)}</th><th>{t('priority', lang)}</th><th>{t('status', lang)}</th></tr></thead>
              <tbody>{defects.map(d => <tr key={d.id}><td>{d.type}</td><td><StatusBadge status={d.priority} /></td><td><StatusBadge status={d.status} /></td></tr>)}</tbody>
            </table>
          )}
        </Card>
      </>
    );
  }

  return null;
}

export function EntrepriseDashboard({ page }: { page: string }) {
  const { profile, lang } = useAuth();
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [defects, setDefects] = useState<Defect[]>([]);
  const [showProof, setShowProof] = useState<Correction | null>(null);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    if (!profile) return;
    const { data: corr } = await supabase.from('corrections').select('*').eq('company_id', profile.id).order('created_at', { ascending: false });
    setCorrections(corr as Correction[] || []);
    if (corr && corr.length > 0) {
      const { data: defs } = await supabase.from('defects').select('*').in('id', corr.map(c => c.defect_id));
      setDefects(defs as Defect[] || []);
    }
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  async function updateCorrection(c: Correction, status: Correction['status']) {
    const updates: any = { status };
    if (status === 'in_progress') updates.started_at = new Date().toISOString();
    if (status === 'completed') updates.completed_at = new Date().toISOString();
    await supabase.from('corrections').update(updates).eq('id', c.id);
    setToast(t('saveSuccess', lang)); load();
  }

  if (page === 'dashboard') {
    const done = corrections.filter(c => c.status === 'completed' || c.status === 'verified').length;
    const active = corrections.filter(c => c.status === 'in_progress').length;
    return (
      <>
        <PageHeader title={`${t('welcome', lang)} ${profile?.full_name || ''}`} subtitle={t('overview', lang)} />
        <div className="stats-grid">
          <StatCard icon={ClipboardList} label={t('corrections', lang)} value={corrections.length} tone="blue" />
          <StatCard icon={Activity} label={t('in_progress', lang)} value={active} tone="orange" />
          <StatCard icon={CheckCircle2} label={t('completed', lang)} value={done} tone="green" />
        </div>
        <Card>
          <div className="panel-head"><div><h3>{t('corrections', lang)}</h3></div></div>
          {corrections.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('description', lang)}</th><th>{t('correctionStatus', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{corrections.map(c => <tr key={c.id}>
                <td>{c.description}</td><td><StatusBadge status={c.status} /></td>
                <td>
                  {c.status === 'pending' && <button className="row-action" onClick={() => updateCorrection(c, 'in_progress')}>{t('in_progress', lang)}</button>}
                  {c.status === 'in_progress' && <>
                    <button className="row-action" onClick={() => updateCorrection(c, 'completed')}>{t('completed', lang)}</button>
                    <button className="row-action" onClick={() => setShowProof(c)}>{t('uploadProof', lang)}</button>
                  </>}
                </td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {showProof && <Modal title={t('uploadProof', lang)} onClose={() => setShowProof(null)}>
          <p style={{ fontSize: '11px', color: '#8291a1' }}>{lang === 'ar' ? 'سيتم إرفاق الدليل قريباً' : 'Preuve à joindre prochainement'}</p>
          <div className="modal-actions"><button className="secondary-btn" onClick={() => setShowProof(null)}>{t('close', lang)}</button></div>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'corrections' || page === 'defects') {
    return (
      <>
        <PageHeader title={page === 'corrections' ? t('corrections', lang) : t('defects', lang)} />
        <Card>
          {page === 'corrections' ? (
            corrections.length === 0 ? <div className="empty-state"><ClipboardList size={48} /><p>{t('none', lang)}</p></div> : (
              <table className="data-table">
                <thead><tr><th>{t('description', lang)}</th><th>{t('correctionStatus', lang)}</th></tr></thead>
                <tbody>{corrections.map(c => <tr key={c.id}><td>{c.description}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody>
              </table>
            )
          ) : (
            defects.length === 0 ? <div className="empty-state"><ScanLine size={48} /><p>{t('none', lang)}</p></div> : (
              <table className="data-table">
                <thead><tr><th>{t('defectType', lang)}</th><th>{t('priority', lang)}</th><th>{t('status', lang)}</th></tr></thead>
                <tbody>{defects.map(d => <tr key={d.id}><td>{d.type}</td><td><StatusBadge status={d.priority} /></td><td><StatusBadge status={d.status} /></td></tr>)}</tbody>
              </table>
            )
          )}
        </Card>
      </>
    );
  }

  return null;
}
