import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Building, Defect, Report } from '../lib/supabase';
import { PageHeader, Card, StatusBadge, Modal } from '../components/Layout';
import { FileText, Building2, AlertTriangle, Plus, CheckCircle2, FilePlus2, Printer, ShieldAlert } from 'lucide-react';

const REPORT_LIMIT_NOTE_AR = 'تنبيه: هذا تقرير أولي آلي ولا يُعد استشارة معتمدة. لا يُغني عن معاينة ميدانية من مهندس مؤهل قبل أي قرار يتعلق بسلامة المبنى.';
const REPORT_LIMIT_NOTE_FR = "Avertissement : ce rapport préliminaire automatisé ne constitue pas une expertise certifiée. Il ne remplace pas une inspection sur site par un ingénieur qualifié avant toute décision relative à la sécurité du bâtiment.";

function ReportPrintView({ report, defect, building, lang, onBack }: {
  report: Report;
  defect: Defect | null;
  building: Building | null;
  lang: 'ar' | 'fr';
  onBack: () => void;
}) {
  const ar = lang === 'ar';
  return (
    <>
      <PageHeader title={ar ? 'عرض التقرير' : 'Aperçu du rapport'} action={
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="secondary-btn" onClick={onBack}>{ar ? 'رجوع' : 'Retour'}</button>
          <button className="primary-btn" onClick={() => window.print()}>
            <Printer size={16} /> {ar ? 'طباعة / حفظ PDF' : 'Imprimer / PDF'}
          </button>
        </div>
      } />
      <Card>
        <div id="report-print-area" dir={ar ? 'rtl' : 'ltr'} style={{ maxWidth: '720px', margin: '0 auto' }}>
          <header style={{ borderBottom: '2px solid #243b53', paddingBottom: '12px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '20px', color: '#243b53' }}>BinaScan</h2>
              <small style={{ color: '#627d98' }}>{ar ? 'منصة الفحص الذكي للمباني' : 'Inspection intelligente des bâtiments'}</small>
            </div>
            <div style={{ textAlign: ar ? 'left' : 'right', fontSize: '12px', color: '#486581' }}>
              <div><strong>{ar ? 'المرجع' : 'Référence'}:</strong> {report.id.slice(0, 8).toUpperCase()}</div>
              <div><strong>{t('date', lang)}:</strong> {new Date(report.created_at).toLocaleDateString(ar ? 'ar' : 'fr')}</div>
            </div>
          </header>

          <h3 style={{ fontSize: '16px', color: '#243b53', marginBottom: '8px' }}>{report.title}</h3>

          <section style={{ marginBottom: '14px' }}>
            <h4 style={{ fontSize: '13px', color: '#486581', marginBottom: '6px' }}>{ar ? 'معلومات المبنى' : 'Informations du bâtiment'}</h4>
            <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
              <tbody>
                <tr><td style={printCell}>{ar ? 'الاسم' : 'Nom'}</td><td style={printCell}>{building?.name || '—'}</td></tr>
                <tr><td style={printCell}>{ar ? 'المدينة' : 'Ville'}</td><td style={printCell}>{building?.city || '—'}</td></tr>
                <tr><td style={printCell}>{t('address', lang)}</td><td style={printCell}>{building?.address || '—'}</td></tr>
              </tbody>
            </table>
          </section>

          {defect && (
            <section style={{ marginBottom: '14px' }}>
              <h4 style={{ fontSize: '13px', color: '#486581', marginBottom: '6px' }}>{ar ? 'العيب المُبلّغ' : 'Défaut signalé'}</h4>
              <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                <tbody>
                  <tr><td style={printCell}>{t('defectType', lang)}</td><td style={printCell}>{defect.type}</td></tr>
                  <tr><td style={printCell}>{t('location', lang)}</td><td style={printCell}>{defect.location || '—'}</td></tr>
                  <tr><td style={printCell}>{t('priority', lang)}</td><td style={printCell}>{defect.priority}</td></tr>
                  <tr><td style={printCell}>{t('description', lang)}</td><td style={printCell}>{defect.description || '—'}</td></tr>
                </tbody>
              </table>
            </section>
          )}

          <section style={{ marginBottom: '14px' }}>
            <h4 style={{ fontSize: '13px', color: '#486581', marginBottom: '6px' }}>{ar ? 'الملخص' : 'Résumé'}</h4>
            <p style={{ fontSize: '13px', lineHeight: 1.7, color: '#243b53' }}>{report.summary || '—'}</p>
          </section>
          <section style={{ marginBottom: '14px' }}>
            <h4 style={{ fontSize: '13px', color: '#486581', marginBottom: '6px' }}>{t('professionalOpinion', lang)}</h4>
            <p style={{ fontSize: '13px', lineHeight: 1.7, color: '#243b53' }}>{report.professional_opinion || '—'}</p>
          </section>
          <section style={{ marginBottom: '14px' }}>
            <h4 style={{ fontSize: '13px', color: '#486581', marginBottom: '6px' }}>{t('recommendation', lang)}</h4>
            <p style={{ fontSize: '13px', lineHeight: 1.7, color: '#243b53' }}>{report.recommendation || '—'}</p>
          </section>

          {report.status === 'signed' && (
            <p style={{ fontSize: '12px', color: '#2e7d4f' }}>
              {ar ? 'مُوقّع إلكترونياً على المنصة.' : 'Signé électroniquement sur la plateforme.'}
            </p>
          )}

          <footer style={{ marginTop: '18px', padding: '10px 12px', background: '#fdf6ec', border: '1px solid #e8d9b5', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <ShieldAlert size={16} color="#b7791f" style={{ flexShrink: 0, marginTop: '2px' }} />
            <p style={{ fontSize: '12px', color: '#7a5d1e', lineHeight: 1.6, margin: 0 }}>
              {ar ? REPORT_LIMIT_NOTE_AR : REPORT_LIMIT_NOTE_FR}
            </p>
          </footer>
        </div>
      </Card>
    </>
  );
}

const printCell: React.CSSProperties = {
  border: '1px solid #d9e2ec',
  padding: '6px 10px',
  color: '#243b53',
};

export function ReportsPage() {
  const { profile, lang } = useAuth();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [defects, setDefects] = useState<Defect[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<string | null>(null);
  const [confirmDefect, setConfirmDefect] = useState<Defect | null>(null);
  const [creating, setCreating] = useState(false);
  const [newReportId, setNewReportId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const [viewReportId, setViewReportId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data: b } = await supabase
      .from('buildings').select('*').order('created_at', { ascending: false });
    const buildingList = (b as Building[]) || [];
    setBuildings(buildingList);

    const { data: d } = await supabase
      .from('defects').select('*').order('created_at', { ascending: false });
    setDefects((d as Defect[]) || []);

    const { data: r } = await supabase
      .from('reports').select('*').order('created_at', { ascending: false });
    setReports((r as Report[]) || []);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => { setToast(''); setToastError(false); }, 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  function notify(msg: string, isError = false) {
    setToast(msg);
    setToastError(isError);
  }

  const defectsByBuilding = (buildingId: string) =>
    defects.filter(d => d.building_id === buildingId);

  const reportForDefect = (defectId: string) =>
    reports.find(r => r.defect_id === defectId);

  const viewReport = reports.find(r => r.id === viewReportId);
  if (viewReport) {
    const vDefect = defects.find(d => d.id === viewReport.defect_id) || null;
    const vBuilding = buildings.find(b => b.id === (viewReport.building_id || vDefect?.building_id)) || null;
    return (
      <ReportPrintView
        report={viewReport}
        defect={vDefect}
        building={vBuilding}
        lang={lang}
        onBack={() => setViewReportId(null)}
      />
    );
  }

  async function createReportForDefect(defect: Defect) {
    if (!profile) return;
    setCreating(true);
    const existing = reportForDefect(defect.id);
    if (existing) {
      setConfirmDefect(null);
      setSelectedBuilding(defect.building_id);
      setNewReportId(existing.id);
      setCreating(false);
      notify(lang === 'ar' ? 'يوجد تقرير لهذا العيب بالفعل' : 'Un rapport existe déjà pour ce défaut');
      return;
    }
    const sevLabel = defect.priority === 'high'
      ? (lang === 'ar' ? 'مرتفعة' : 'haute')
      : defect.priority === 'medium' ? (lang === 'ar' ? 'متوسطة' : 'moyenne') : (lang === 'ar' ? 'منخفضة' : 'basse');
    const building = buildings.find(b => b.id === defect.building_id);
    const title = lang === 'ar'
      ? `تقرير فني - ${defect.type} - ${building?.name || ''}`
      : `Rapport technique - ${defect.type} - ${building?.name || ''}`;
    const summary = lang === 'ar'
      ? `تم رصد عيب "${defect.type}" في ${defect.location || 'المبنى'} بأولوية ${sevLabel}. ${defect.description || ''}`
      : `Défaut "${defect.type}" relevé au niveau de ${defect.location || 'du bâtiment'}, priorité ${sevLabel}. ${defect.description || ''}`;
    const opinion = lang === 'ar'
      ? `بناءً على المعاينة الأولية، يتطلب العيب معاينة فنية دقيقة لتقييم مدى تأثيره على سلامة الهيكل. الخطورة الحالية: ${sevLabel}.`
      : `Suite au constat initial, ce défaut nécessite une inspection technique détaillée pour évaluer son impact sur la structure. Gravité actuelle : ${sevLabel}.`;
    const recommendation = lang === 'ar'
      ? 'يُوصى بإسناد معاينة ميدانية لأحد الفنيين المختصين ومتابعة أعمال التصحيح قبل تفاقم الضرر.'
      : 'Il est recommandé d\'assigner une inspection de terrain à un technicien qualifié et de suivre les travaux de correction avant aggravation.';

    const { data, error } = await supabase.from('reports').insert({
      defect_id: defect.id,
      building_id: defect.building_id,
      title,
      summary,
      professional_opinion: opinion,
      recommendation,
      status: 'draft',
      created_by: profile.id,
    }).select().single();

    setCreating(false);
    if (error || !data) {
      notify(lang === 'ar' ? 'تعذّر إنشاء التقرير' : 'Échec de la création du rapport', true);
      return;
    }
    setConfirmDefect(null);
    setSelectedBuilding(defect.building_id);
    setNewReportId((data as Report).id);
    notify(lang === 'ar' ? 'تم إنشاء التقرير بنجاح' : 'Rapport créé avec succès');
    load();
  }

  return (
    <>
      <PageHeader
        title={t('reports', lang)}
        subtitle={lang === 'ar'
          ? 'اضغط على أي عيب لإنشاء تقرير فني خاص به'
          : 'Cliquez sur un défaut pour créer son rapport technique'}
      />

      {buildings.length === 0 && (
        <div className="empty-state"><Building2 size={48} /><p>{t('noBuildings', lang)}</p></div>
      )}

      {buildings.map(b => {
        const bDefects = defectsByBuilding(b.id);
        const expanded = selectedBuilding === b.id;
        return (
          <Card key={b.id}>
            <div
              className="panel-head"
              style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              onClick={() => setSelectedBuilding(expanded ? null : b.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Building2 size={20} />
                <div>
                  <h3 style={{ margin: 0 }}>{b.name}</h3>
                  <small style={{ color: '#627d98' }}>{b.city}{b.address ? `, ${b.address}` : ''}</small>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <StatusBadge status={b.status} />
                <span style={{ fontSize: '13px', color: '#486581', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <AlertTriangle size={14} /> {bDefects.length}
                </span>
              </div>
            </div>

            {expanded && (
              bDefects.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px 12px' }}>
                  <CheckCircle2 size={32} />
                  <p>{lang === 'ar' ? 'لا توجد أضرار مسجلة في هذا المبنى' : 'Aucun défaut enregistré pour ce bâtiment'}</p>
                </div>
              ) : (
                <div style={{ marginTop: '12px' }}>
                  {bDefects.map(d => {
                    const rep = reportForDefect(d.id);
                    return (
                      <div
                        key={d.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => { if (rep) { setViewReportId(rep.id); return; } setConfirmDefect(d); setNewReportId(null); }}
                        onKeyDown={e => { if (e.key === 'Enter') { if (rep) { setViewReportId(rep.id); return; } setConfirmDefect(d); setNewReportId(null); } }}
                        style={{
                          padding: '12px', border: `1px solid ${newReportId === rep?.id ? '#4a8a63' : '#d9e2ec'}`,
                          borderRadius: '10px', marginBottom: '10px', cursor: 'pointer',
                          background: newReportId === rep?.id ? '#f0f8f2' : '#fff',
                          transition: 'background 0.2s, border-color 0.2s',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '14px' }}>{d.type}</strong>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <StatusBadge status={d.priority} />
                            <StatusBadge status={d.status} />
                          </div>
                        </div>
                        <div style={{ color: '#627d98', fontSize: '12px', marginTop: '6px' }}>
                          {d.location || '—'}{d.description ? ` · ${d.description}` : ''}
                        </div>
                        <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: rep ? '#2e7d4f' : '#486581' }}>
                          {rep
                            ? <><FileText size={14} /> {lang === 'ar' ? `تقرير: ${rep.title}` : `Rapport : ${rep.title}`}</>
                            : <><FilePlus2 size={14} /> {lang === 'ar' ? 'اضغط لإنشاء تقرير لهذا العيب' : 'Cliquer pour créer un rapport'}</>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </Card>
        );
      })}

      {reports.length > 0 && (
        <Card>
          <h3 style={{ marginBottom: '12px' }}>{t('reports', lang)} ({reports.length})</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('name', lang)}</th>
                <th>{t('reportStatus', lang)}</th>
                <th>{t('date', lang)}</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(r => (
                <tr key={r.id}>
                  <td>
                    <button
                      className="link-btn"
                      style={{ background: 'none', border: 'none', color: '#1f5f8b', cursor: 'pointer', textDecoration: 'underline', padding: 0, font: 'inherit' }}
                      onClick={() => setViewReportId(r.id)}
                    >
                      {r.title}
                    </button>
                  </td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{new Date(r.created_at).toLocaleDateString(lang === 'ar' ? 'ar' : 'fr')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {confirmDefect && (
        <Modal
          title={lang === 'ar' ? 'إنشاء تقرير' : 'Créer un rapport'}
          onClose={() => setConfirmDefect(null)}
        >
          <p style={{ fontSize: '14px', lineHeight: 1.6, color: '#243b53' }}>
            {lang === 'ar'
              ? <>هل تريد إنشاء تقرير للعيب <strong>{confirmDefect.type}</strong>؟</>
              : <>Voulez-vous créer un rapport pour le défaut <strong>{confirmDefect.type}</strong> ?</>}
          </p>
          <div className="modal-actions" style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button className="secondary-btn" onClick={() => setConfirmDefect(null)}>{t('cancel', lang)}</button>
            <button
              className="primary-btn"
              disabled={creating}
              onClick={() => createReportForDefect(confirmDefect)}
              style={{ opacity: creating ? 0.6 : 1 }}
            >
              <Plus size={16} /> {creating ? t('loading', lang) : (lang === 'ar' ? 'إنشاء التقرير' : 'Créer le rapport')}
            </button>
          </div>
        </Modal>
      )}

      {toast && (
        <div className="toast" style={toastError ? { background: '#c0392b' } : undefined}>{toast}</div>
      )}
    </>
  );
}
