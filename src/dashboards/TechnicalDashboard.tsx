import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Inspection, Defect, Report, Profile } from '../lib/supabase';
import { PageHeader, StatCard, Card, StatusBadge, Modal } from '../components/Layout';
import { ReportsPage } from '../components/ReportsPage';
import { ClipboardList, ScanLine, FileText, Plus, CheckCircle2, Activity, Eye, Edit } from 'lucide-react';

export function TechnicienDashboard({ page }: { page: string }) {
  const { profile, lang } = useAuth();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [defects, setDefects] = useState<Defect[]>([]);
  const [showMeasure, setShowMeasure] = useState<Inspection | null>(null);
  const [measureForm, setMeasureForm] = useState({ label: '', value: '', unit: '', observation: '' });
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    if (!profile) return;
    const [{ data: insp }, { data: defs }] = await Promise.all([
      supabase.from('inspections').select('*').eq('assigned_to', profile.id).order('created_at', { ascending: false }),
      supabase.from('defects').select('*').order('created_at', { ascending: false }).limit(10),
    ]);
    setInspections(insp as Inspection[] || []);
    setDefects(defs as Defect[] || []);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  async function updateStatus(insp: Inspection, status: Inspection['status']) {
    const updates: any = { status };
    if (status === 'completed') updates.completed_date = new Date().toISOString().slice(0, 10);
    await supabase.from('inspections').update(updates).eq('id', insp.id);
    setToast(t('saveSuccess', lang)); load();
  }

  async function addMeasurement(e: React.FormEvent) {
    e.preventDefault();
    if (!showMeasure || !profile) return;
    await supabase.from('inspection_measurements').insert({
      inspection_id: showMeasure.id, label: measureForm.label, value: measureForm.value,
      unit: measureForm.unit, observation: measureForm.observation, created_by: profile.id,
    });
    setMeasureForm({ label: '', value: '', unit: '', observation: '' });
    setToast(t('saveSuccess', lang));
  }

  if (page === 'dashboard') {
    const completed = inspections.filter(i => i.status === 'completed').length;
    const active = inspections.filter(i => i.status === 'assigned' || i.status === 'in_progress').length;
    return (
      <>
        <PageHeader title={`${t('welcome', lang)} ${profile?.full_name || ''}`} subtitle={t('overview', lang)} />
        <div className="stats-grid">
          <StatCard icon={ClipboardList} label={t('missions', lang)} value={inspections.length} tone="blue" />
          <StatCard icon={Activity} label={t('in_progress', lang)} value={active} tone="orange" />
          <StatCard icon={CheckCircle2} label={t('completed', lang)} value={completed} tone="green" />
        </div>
        <Card>
          <div className="panel-head"><div><h3>{t('missions', lang)}</h3></div></div>
          {inspections.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('status', lang)}</th><th>{t('scheduledDate', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{inspections.map(i => <tr key={i.id}>
                <td><StatusBadge status={i.status} /></td>
                <td>{i.scheduled_date || '—'}</td>
                <td>
                  {i.status === 'assigned' && <button className="row-action" onClick={() => updateStatus(i, 'in_progress')}>{t('in_progress', lang)}</button>}
                  {i.status === 'in_progress' && <>
                    <button className="row-action" onClick={() => setShowMeasure(i)}>{t('measurements', lang)}</button>
                    <button className="row-action" onClick={() => updateStatus(i, 'completed')}>{t('completeInspection', lang)}</button>
                  </>}
                </td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'missions') {
    return (
      <>
        <PageHeader title={t('missions', lang)} />
        <Card>
          {inspections.length === 0 ? <div className="empty-state"><ClipboardList size={48} /><p>{t('none', lang)}</p></div> : (
            <table className="data-table">
              <thead><tr><th>{t('status', lang)}</th><th>{t('scheduledDate', lang)}</th><th>{t('observations', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{inspections.map(i => <tr key={i.id}>
                <td><StatusBadge status={i.status} /></td><td>{i.scheduled_date || '—'}</td><td>{i.notes || '—'}</td>
                <td><button className="row-action" onClick={() => setShowMeasure(i)}><Edit size={14} /></button></td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {showMeasure && <Modal title={t('measurements', lang)} onClose={() => setShowMeasure(null)}>
          <form onSubmit={addMeasurement} className="form-grid">
            <label className="form-label">{t('name', lang)} <span className="req">*</span><input className="form-input" required value={measureForm.label} onChange={e => setMeasureForm({ ...measureForm, label: e.target.value })} /></label>
            <div className="form-row-2">
              <label className="form-label">{t('measurements', lang)}<input className="form-input" value={measureForm.value} onChange={e => setMeasureForm({ ...measureForm, value: e.target.value })} /></label>
              <label className="form-label">{t('type', lang)}<input className="form-input" value={measureForm.unit} onChange={e => setMeasureForm({ ...measureForm, unit: e.target.value })} /></label>
            </div>
            <label className="form-label">{t('observations', lang)}<textarea className="form-textarea" value={measureForm.observation} onChange={e => setMeasureForm({ ...measureForm, observation: e.target.value })} /></label>
            <div className="modal-actions"><button type="submit" className="primary-btn">{t('save', lang)}</button></div>
          </form>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'defects') {
    return (
      <>
        <PageHeader title={t('defects', lang)} />
        <Card>
          {defects.length === 0 ? <div className="empty-state"><ScanLine size={48} /><p>{t('none', lang)}</p></div> : (
            <table className="data-table">
              <thead><tr><th>{t('defectType', lang)}</th><th>{t('category', lang)}</th><th>{t('location', lang)}</th><th>{t('priority', lang)}</th><th>{t('status', lang)}</th></tr></thead>
              <tbody>{defects.map(d => <tr key={d.id}>
                <td>{d.type}</td><td>{d.category_name}</td><td>{d.location}</td><td><StatusBadge status={d.priority} /></td><td><StatusBadge status={d.status} /></td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
      </>
    );
  }

  if (page === 'reports') {
    return <ReportsPage />;
  }

  return null;
}

export function IngenieurDashboard({ page }: { page: string }) {
  const { profile, lang } = useAuth();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [showReport, setShowReport] = useState<Inspection | null>(null);
  const [reportForm, setReportForm] = useState({ title: '', summary: '', professional_opinion: '', recommendation: '' });
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    if (!profile) return;
    const [{ data: insp }, { data: reps }] = await Promise.all([
      supabase.from('inspections').select('*').order('created_at', { ascending: false }),
      supabase.from('reports').select('*').order('created_at', { ascending: false }).limit(20),
    ]);
    setInspections(insp as Inspection[] || []);
    setReports(reps as Report[] || []);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  async function createReport(e: React.FormEvent) {
    e.preventDefault();
    if (!showReport || !profile) return;
    await supabase.from('reports').insert({
      inspection_id: showReport.id, building_id: showReport.building_id,
      title: reportForm.title, summary: reportForm.summary,
      professional_opinion: reportForm.professional_opinion, recommendation: reportForm.recommendation,
      status: 'draft', created_by: profile.id,
    });
    setShowReport(null); setReportForm({ title: '', summary: '', professional_opinion: '', recommendation: '' });
    setToast(t('saveSuccess', lang)); load();
  }

  async function signReport(reportId: string) {
    const { error } = await supabase.rpc('sign_report', { p_report_id: reportId });
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setToast(t('saveSuccess', lang)); load();
  }

  if (page === 'dashboard') {
    const pending = reports.filter(r => r.status === 'draft' || r.status === 'pending_review').length;
    const signed = reports.filter(r => r.status === 'signed').length;
    return (
      <>
        <PageHeader title={`${t('welcome', lang)} ${profile?.full_name || ''}`} subtitle={t('overview', lang)} />
        <div className="stats-grid">
          <StatCard icon={ClipboardList} label={t('missions', lang)} value={inspections.length} tone="blue" />
          <StatCard icon={FileText} label={t('reports', lang)} value={reports.length} tone="purple" />
          <StatCard icon={Edit} label={t('pending_review', lang)} value={pending} tone="orange" />
          <StatCard icon={CheckCircle2} label={t('signed', lang)} value={signed} tone="green" />
        </div>
        <Card>
          <div className="panel-head"><div><h3>{t('reports', lang)}</h3></div></div>
          {reports.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('name', lang)}</th><th>{t('reportStatus', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{reports.map(r => <tr key={r.id}>
                <td>{r.title}</td><td><StatusBadge status={r.status} /></td>
                <td>{r.status !== 'signed' && <button className="row-action" onClick={() => signReport(r.id)}>{t('signReport', lang)}</button>}</td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'missions') {
    return (
      <>
        <PageHeader title={t('missions', lang)} />
        <Card>
          {inspections.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('status', lang)}</th><th>{t('scheduledDate', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{inspections.map(i => <tr key={i.id}>
                <td><StatusBadge status={i.status} /></td><td>{i.scheduled_date || '—'}</td>
                <td><button className="row-action" onClick={() => setShowReport(i)}>{t('createReport', lang)}</button></td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {showReport && <Modal title={t('createReport', lang)} onClose={() => setShowReport(null)}>
          <form onSubmit={createReport} className="form-grid">
            <label className="form-label">{t('name', lang)} <span className="req">*</span><input className="form-input" required value={reportForm.title} onChange={e => setReportForm({ ...reportForm, title: e.target.value })} /></label>
            <label className="form-label">{t('description', lang)}<textarea className="form-textarea" value={reportForm.summary} onChange={e => setReportForm({ ...reportForm, summary: e.target.value })} /></label>
            <label className="form-label">{t('professionalOpinion', lang)}<textarea className="form-textarea" value={reportForm.professional_opinion} onChange={e => setReportForm({ ...reportForm, professional_opinion: e.target.value })} /></label>
            <label className="form-label">{t('recommendation', lang)}<textarea className="form-textarea" value={reportForm.recommendation} onChange={e => setReportForm({ ...reportForm, recommendation: e.target.value })} /></label>
            <div className="modal-actions"><button type="submit" className="primary-btn">{t('save', lang)}</button></div>
          </form>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'reports' || page === 'analytics') {
    if (page === 'reports') return <ReportsPage />;
    return (
      <>
        <PageHeader title={t('analytics', lang)} />
        <Card>
          {reports.length === 0 ? <div className="empty-state"><FileText size={48} /><p>{t('none', lang)}</p></div> : (
            <table className="data-table">
              <thead><tr><th>{t('name', lang)}</th><th>{t('reportStatus', lang)}</th><th>{t('date', lang)}</th><th>{t('actions', lang)}</th></tr></thead>
              <tbody>{reports.map(r => <tr key={r.id}>
                <td>{r.title}</td><td><StatusBadge status={r.status} /></td><td>{new Date(r.created_at).toLocaleDateString()}</td>
                <td>{r.status !== 'signed' && <button className="row-action" onClick={() => signReport(r.id)}>{t('signReport', lang)}</button>}</td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
      </>
    );
  }

  return null;
}
