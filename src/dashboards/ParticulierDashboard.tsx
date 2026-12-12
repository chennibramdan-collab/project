import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Building, Defect } from '../lib/supabase';
import { PageHeader, StatCard, Card, StatusBadge, Modal } from '../components/Layout';
import { ReportsPage } from '../components/ReportsPage';
import { Building2, ClipboardList, FileText, Plus, AlertTriangle, CheckCircle2, Activity, MapPin, Eye, Download } from 'lucide-react';

export function ParticulierDashboard({ page }: { page: string }) {
  const { profile, lang } = useAuth();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [defects, setDefects] = useState<Defect[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [buildingTypes, setBuildingTypes] = useState<any[]>([]);
  const [defectCats, setDefectCats] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', type_id: '', city: '', address: '', floors: '1', year: '' });
  const [defectForm, setDefectForm] = useState({ building_id: '', type: '', category_id: '', location: '', description: '' });
  const [showDefect, setShowDefect] = useState(false);
  const [toast, setToast] = useState('');

  const loadData = useCallback(async () => {
    if (!profile) return;
    const { data: b } = await supabase.from('buildings').select('*').eq('owner_id', profile.id).order('created_at', { ascending: false });
    const buildingList = b as Building[] || [];
    setBuildings(buildingList);

    const [{ data: bt }, { data: dc }] = await Promise.all([
      supabase.from('building_types').select('*'),
      supabase.from('defect_categories').select('*'),
    ]);
    setBuildingTypes(bt || []);
    setDefectCats(dc || []);

    if (buildingList.length > 0) {
      const { data: d } = await supabase.from('defects').select('*').in('building_id', buildingList.map(b => b.id)).order('created_at', { ascending: false }).limit(5);
      setDefects(d as Defect[] || []);
    } else {
      setDefects([]);
    }
  }, [profile]);

  useEffect(() => { loadData(); }, [loadData]);

  async function addBuilding(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const { error } = await supabase.from('buildings').insert({
      name: form.name, type_id: form.type_id || null, city: form.city, address: form.address,
      floors: Number(form.floors) || 1, year_built: Number(form.year) || null,
      owner_id: profile.id, status: 'stable',
    });
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setShowAdd(false); setForm({ name: '', type_id: '', city: '', address: '', floors: '1', year: '' });
    setToast(t('saveSuccess', lang)); loadData();
  }

  async function declareDefect(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const cat = defectCats.find(c => c.id === defectForm.category_id);
    const { error } = await supabase.from('defects').insert({
      building_id: defectForm.building_id, type: defectForm.type,
      category_id: defectForm.category_id || null, category_name: cat ? (lang === 'ar' ? cat.name_ar : cat.name_fr) : '',
      location: defectForm.location, description: defectForm.description,
      priority: 'medium', status: 'pending', declared_by: profile.id,
    });
    if (error) { setToast(t('errorOccurred', lang)); return; }
    setShowDefect(false); setDefectForm({ building_id: '', type: '', category_id: '', location: '', description: '' });
    setToast(t('saveSuccess', lang)); loadData();
  }

  if (page === 'dashboard') {
    const high = defects.filter(d => d.priority === 'high').length;
    return (
      <>
        <PageHeader title={`${t('welcome', lang)} ${profile?.full_name || ''}`} subtitle={t('overview', lang)} />
        <div className="stats-grid">
          <StatCard icon={Building2} label={t('myBuildings', lang)} value={buildings.length} tone="blue" />
          <StatCard icon={ClipboardList} label={t('defects', lang)} value={defects.length} tone="purple" />
          <StatCard icon={AlertTriangle} label={t('high', lang)} value={high} tone="orange" />
          <StatCard icon={CheckCircle2} label={t('stable', lang)} value={buildings.filter(b => b.status === 'stable').length} tone="green" />
        </div>
        <Card>
          <div className="panel-head"><div><h3>{t('recentDefects', lang)}</h3></div></div>
          {defects.length === 0 ? <div className="empty-state">{t('none', lang)}</div> : (
            <table className="data-table">
              <thead><tr><th>{t('defectType', lang)}</th><th>{t('location', lang)}</th><th>{t('priority', lang)}</th><th>{t('status', lang)}</th></tr></thead>
              <tbody>{defects.map(d => <tr key={d.id}>
                <td>{d.type}</td><td>{d.location}</td><td><StatusBadge status={d.priority} /></td><td><StatusBadge status={d.status} /></td>
              </tr>)}</tbody>
            </table>
          )}
        </Card>
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'buildings') {
    return (
      <>
        <PageHeader title={t('myBuildings', lang)} subtitle="" action={
          <button className="primary-btn" onClick={() => setShowAdd(true)}><Plus size={16} /> {t('addBuilding', lang)}</button>
        } />
        {buildings.length === 0 ? <div className="empty-state"><Building2 size={48} /><p>{t('noBuildings', lang)}</p></div> : (
          <div className="building-grid">
            {buildings.map(b => (
              <div className="building-card" key={b.id}>
                <div className="building-card-top"><div className="building-icon"><Building2 size={22} /></div></div>
                <h3>{b.name}</h3>
                <p><MapPin size={14} /> {b.city}{b.address ? `, ${b.address}` : ''}</p>
                <div className="building-meta">
                  <span>{b.floors} {t('floors', lang)}</span>
                  <StatusBadge status={b.status} />
                </div>
                <div className="building-card-bottom">
                  <div><strong>{defects.filter(d => d.building_id === b.id).length}</strong><small>{t('defects', lang)}</small></div>
                </div>
              </div>
            ))}
          </div>
        )}
        {showAdd && <Modal title={t('addBuilding', lang)} onClose={() => setShowAdd(false)}>
          <form onSubmit={addBuilding} className="form-grid">
            <label className="form-label">{t('name', lang)} <span className="req">*</span><input className="form-input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
            <label className="form-label">{t('buildingType', lang)}<select className="form-select" value={form.type_id} onChange={e => setForm({ ...form, type_id: e.target.value })}>
              <option value="">—</option>{buildingTypes.map(bt => <option key={bt.id} value={bt.id}>{lang === 'ar' ? bt.name_ar : bt.name_fr}</option>)}
            </select></label>
            <div className="form-row-2">
              <label className="form-label">{t('city', lang)}<input className="form-input" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label>
              <label className="form-label">{t('floors', lang)}<input className="form-input" type="number" min="1" value={form.floors} onChange={e => setForm({ ...form, floors: e.target.value })} /></label>
            </div>
            <label className="form-label">{t('address', lang)}<input className="form-input" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></label>
            <label className="form-label">{t('year', lang)}<input className="form-input" type="number" value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} /></label>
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
        <PageHeader title={t('defects', lang)} action={
          <button className="primary-btn" onClick={() => { setDefectForm({ ...defectForm, building_id: buildings[0]?.id || '' }); setShowDefect(true); }}><Plus size={16} /> {t('declareDefect', lang)}</button>
        } />
        {defects.length === 0 ? <div className="empty-state"><ClipboardList size={48} /><p>{t('none', lang)}</p></div> : (
          <Card><table className="data-table">
            <thead><tr><th>{t('defectType', lang)}</th><th>{t('category', lang)}</th><th>{t('location', lang)}</th><th>{t('priority', lang)}</th><th>{t('status', lang)}</th></tr></thead>
            <tbody>{defects.map(d => <tr key={d.id}>
              <td>{d.type}</td><td>{d.category_name}</td><td>{d.location}</td><td><StatusBadge status={d.priority} /></td><td><StatusBadge status={d.status} /></td>
            </tr>)}</tbody>
          </table></Card>
        )}
        {showDefect && <Modal title={t('declareDefect', lang)} onClose={() => setShowDefect(false)}>
          <form onSubmit={declareDefect} className="form-grid">
            <label className="form-label">{t('buildings', lang)} <span className="req">*</span>
              <select className="form-select" required value={defectForm.building_id} onChange={e => setDefectForm({ ...defectForm, building_id: e.target.value })}>
                <option value="">—</option>{buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <label className="form-label">{t('defectType', lang)} <span className="req">*</span><input className="form-input" required value={defectForm.type} onChange={e => setDefectForm({ ...defectForm, type: e.target.value })} /></label>
            <label className="form-label">{t('category', lang)}<select className="form-select" value={defectForm.category_id} onChange={e => setDefectForm({ ...defectForm, category_id: e.target.value })}>
              <option value="">—</option>{defectCats.map(c => <option key={c.id} value={c.id}>{lang === 'ar' ? c.name_ar : c.name_fr}</option>)}
            </select></label>
            <label className="form-label">{t('defectLocation', lang)}<input className="form-input" value={defectForm.location} onChange={e => setDefectForm({ ...defectForm, location: e.target.value })} /></label>
            <label className="form-label">{t('description', lang)}<textarea className="form-textarea" value={defectForm.description} onChange={e => setDefectForm({ ...defectForm, description: e.target.value })} /></label>
            <div className="modal-actions"><button type="submit" className="primary-btn">{t('save', lang)}</button></div>
          </form>
        </Modal>}
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  if (page === 'reports') {
    return <ReportsPage />;
  }

  return null;
}
