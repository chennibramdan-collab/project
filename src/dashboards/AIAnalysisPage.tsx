import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Building, AIAnalysis } from '../lib/supabase';
import { PageHeader, Card, StatusBadge } from '../components/Layout';
import { ScanLine, Upload, Sparkles, Image as ImageIcon, AlertTriangle, Camera } from 'lucide-react';

interface DetectedDefect {
  type: string;
  type_fr: string;
  confidence: number;
  location: string;
  severity: string;
}

interface AnalysisResponse {
  success: boolean;
  analysis?: {
    id?: string;
    defects: DetectedDefect[];
    severity: string;
    confidence: number;
    summary: string;
    summary_fr: string;
  };
  error?: string;
}

type ManualClassification = {
  category_id: string;
  item_id: string;
  location: string;
  description: string;
};

export function AIAnalysisPage() {
  const { profile, lang } = useAuth();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingId, setBuildingId] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResponse['analysis'] | null>(null);
  const [history, setHistory] = useState<AIAnalysis[]>([]);
  const [error, setError] = useState('');
  const [aiNotConfigured, setAiNotConfigured] = useState(false);
  const [cameraType, setCameraType] = useState('');
  const [defectCats, setDefectCats] = useState<any[]>([]);
  const [pathologyItems, setPathologyItems] = useState<any[]>([]);
  const [manual, setManual] = useState<ManualClassification>({ category_id: '', item_id: '', location: '', description: '' });
  const [manualSaved, setManualSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadHistory = useCallback(async () => {
    const { data } = await supabase
      .from('ai_analysis')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);
    setHistory((data as AIAnalysis[]) || []);
  }, []);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const { data: b } = await supabase.from('buildings').select('*').order('created_at', { ascending: false });
      setBuildings((b as Building[]) || []);
      const [{ data: dc }, { data: pi }] = await Promise.all([
        supabase.from('defect_categories').select('*').order('name_fr'),
        supabase.from('pathology_items').select('*').order('name_fr'),
      ]);
      setDefectCats(dc || []);
      setPathologyItems(pi || []);
      loadHistory();
    })();
  }, [profile, loadHistory]);

  function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      setError(lang === 'ar' ? 'حجم الصورة كبير (الحد 5 ميغابايت)' : 'Image trop lourde (max 5 Mo)');
      return;
    }
    setError('');
    setPhoto(f);
    setPhotoPreview(URL.createObjectURL(f));
    setResult(null);
  }

  async function analyze() {
    if (!photo) return;
    setAnalyzing(true);
    setError('');
    setResult(null);
    setAiNotConfigured(false);
    if (!cameraType) {
      setError(lang === 'ar' ? 'اختر نوع جهاز التصوير أولاً' : "Sélectionnez d'abord le type d'appareil");
      setAnalyzing(false);
      return;
    }

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(photo);
    });

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    try {
      const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analyze-building`;
      const resp = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ photoUrl: base64, buildingId: buildingId || undefined }),
      });
      const json: AnalysisResponse = await resp.json();
      if (!resp.ok || !json.success || !json.analysis) {
        if (json.error === 'ai_not_configured') {
          setAiNotConfigured(true);
        } else {
          setError(t('errorOccurred', lang));
        }
      } else {
        setResult(json.analysis);
        loadHistory();
      }
    } catch {
      setError(t('errorOccurred', lang));
    }
    setAnalyzing(false);
  }

  async function saveManual(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !buildingId || !manual.item_id) return;
    const item = pathologyItems.find(p => p.id === manual.item_id);
    const cat = defectCats.find(c => c.id === manual.category_id);
    const { error: insErr } = await supabase.from('defects').insert({
      building_id: buildingId,
      type: lang === 'ar' ? (item?.name_ar || '') : (item?.name_fr || ''),
      category_id: manual.category_id || null,
      category_name: cat ? (lang === 'ar' ? cat.name_ar : cat.name_fr) : '',
      location: manual.location,
      description: manual.description,
      priority: 'medium',
      status: 'under_review',
      declared_by: profile.id,
    });
    if (insErr) {
      setError(t('errorOccurred', lang));
      return;
    }
    setManual({ category_id: '', item_id: '', location: '', description: '' });
    setManualSaved(true);
    setTimeout(() => setManualSaved(false), 4000);
  }

  const filteredItems = manual.category_id
    ? pathologyItems.filter(p => p.category_id === manual.category_id)
    : pathologyItems;

  const severityLabel = (s: string) =>
    s === 'critical' ? t('critical', lang) : s === 'high' ? t('high', lang) : s === 'medium' ? t('medium', lang) : t('low', lang);

  return (
    <>
      <PageHeader title={t('aiAnalysis', lang)} subtitle={t('aiFeatureInfo', lang)} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        <Card>
          <h3 style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Upload size={18} /> {t('uploadBuildingPhoto', lang)}
          </h3>
          <div className="form-grid">
            <label className="form-label">
              {t('selectBuilding', lang)}
              <select className="form-select" value={buildingId} onChange={e => setBuildingId(e.target.value)}>
                <option value="">—</option>
                {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <div
              onClick={() => fileRef.current?.click()}
              style={{
                border: '2px dashed #9fb3c8', borderRadius: '10px', padding: '24px', textAlign: 'center',
                cursor: 'pointer', minHeight: '140px', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: '8px', background: '#f0f4f8',
              }}
            >
              {photoPreview ? (
                <img src={photoPreview} alt="preview" style={{ maxWidth: '100%', maxHeight: '160px', borderRadius: '8px' }} />
              ) : (
                <>
                  <ImageIcon size={32} color="#486581" />
                  <span style={{ fontSize: '13px', color: '#486581' }}>{t('uploadPhoto', lang)}</span>
                </>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickPhoto} />
            <label className="form-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Camera size={14} /> {lang === 'ar' ? 'جهاز التصوير المستعمل' : 'Appareil de capture'}</span> <span className="req">*</span>
              <select className="form-select" required value={cameraType} onChange={e => setCameraType(e.target.value)}>
                <option value="">—</option>
                <option value="smartphone">Smartphone</option>
                <option value="dslr">DSLR</option>
                <option value="mirrorless">Mirrorless</option>
                <option value="thermal">{lang === 'ar' ? 'كاميرا حرارية' : 'Caméra thermique'}</option>
                <option value="inspection">{lang === 'ar' ? 'كاميرا فحص احترافية' : "Caméra d'inspection professionnelle"}</option>
              </select>
            </label>
            {error && <div style={{ color: '#cf5c5c', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}><AlertTriangle size={15} /> {error}</div>}
            <button className="primary-btn" disabled={!photo || analyzing} onClick={analyze} style={{ opacity: !photo || analyzing ? 0.6 : 1 }}>
              <Sparkles size={16} /> {analyzing ? t('analyzing', lang) : t('analyzePhoto', lang)}
            </button>
          </div>
        </Card>

        <Card>
          <h3 style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ScanLine size={18} /> {t('aiResults', lang)}
          </h3>
          {!result ? (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              <Sparkles size={40} />
              <p>{t('noResults', lang)}</p>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap' }}>
                <StatusBadge status={result.severity === 'critical' ? 'critical' : result.severity} />
                <span style={{ fontSize: '13px', color: '#486581' }}>
                  {t('confidence', lang)}: {Math.round((result.confidence || 0) * 100)}%
                </span>
              </div>
              <p style={{ fontSize: '13px', lineHeight: 1.6, color: '#243b53', marginBottom: '12px' }}>
                {lang === 'ar' ? result.summary : result.summary_fr}
              </p>
              <h4 style={{ fontSize: '13px', marginBottom: '8px' }}>{t('detectedDefects', lang)} ({result.defects.length})</h4>
              {result.defects.map((d, i) => (
                <div key={i} style={{ padding: '10px', border: '1px solid #d9e2ec', borderRadius: '8px', marginBottom: '8px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <strong>{lang === 'ar' ? d.type : d.type_fr}</strong>
                    <span style={{ color: d.severity === 'high' ? '#cf5c5c' : d.severity === 'medium' ? '#d9822b' : '#4a8a63' }}>
                      {severityLabel(d.severity)} · {Math.round(d.confidence * 100)}%
                    </span>
                  </div>
                  <div style={{ color: '#627d98', fontSize: '12px', marginTop: '4px' }}>{d.location}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {aiNotConfigured && (
        <Card>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '8px' }}>
            <AlertTriangle size={20} color="#d9822b" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ fontSize: '14px', color: '#243b53' }}>
                {lang === 'ar' ? 'التحليل الآلي غير مُهيّأ' : 'Analyse IA non configurée'}
              </strong>
              <p style={{ fontSize: '13px', color: '#627d98', marginTop: '6px', lineHeight: 1.6 }}>
                {lang === 'ar'
                  ? 'لم يتم إضافة مفتاح محرك التحليل بعد، لذلك لم يُجرَ أي تحليل آلي ولن تُعرض أي نتائج مصطنعة. يمكنك تصنيف العيب يدوياً من النموذج أدناه، وسيستعرضه مختص مؤهل لاحقاً.'
                  : "Le moteur d'analyse IA n'est pas encore configuré : aucune analyse n'a été effectuée et aucun résultat fictif n'est affiché. Classifiez le défaut manuellement ci-dessous ; un professionnel qualifié le vérifiera."}
              </p>
            </div>
          </div>
        </Card>
      )}

      {aiNotConfigured && (
        <Card>
          <h3 style={{ marginBottom: '12px' }}>
            {lang === 'ar' ? 'التصنيف اليدوي للعيب' : 'Classification manuelle du défaut'}
          </h3>
          <form onSubmit={saveManual} className="form-grid">
            <div className="form-row-2">
              <label className="form-label">
                {t('selectBuilding', lang)} <span className="req">*</span>
                <select className="form-select" required value={buildingId} onChange={e => setBuildingId(e.target.value)}>
                  <option value="">—</option>
                  {buildings.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                {t('category', lang)}
                <select className="form-select" value={manual.category_id} onChange={e => setManual({ ...manual, category_id: e.target.value, item_id: '' })}>
                  <option value="">—</option>
                  {defectCats.map(c => <option key={c.id} value={c.id}>{lang === 'ar' ? c.name_ar : c.name_fr}</option>)}
                </select>
              </label>
            </div>
            <label className="form-label">
              {t('defectType', lang)} <span className="req">*</span>
              <select className="form-select" required value={manual.item_id} onChange={e => setManual({ ...manual, item_id: e.target.value })}>
                <option value="">—</option>
                {filteredItems.map(p => <option key={p.id} value={p.id}>{lang === 'ar' ? p.name_ar : p.name_fr}</option>)}
              </select>
            </label>
            <label className="form-label">
              {t('defectLocation', lang)}
              <input className="form-input" value={manual.location} onChange={e => setManual({ ...manual, location: e.target.value })} />
            </label>
            <label className="form-label">
              {t('description', lang)}
              <textarea className="form-textarea" value={manual.description} onChange={e => setManual({ ...manual, description: e.target.value })} />
            </label>
            <div className="modal-actions">
              <button type="submit" className="primary-btn" disabled={!buildingId || !manual.item_id} style={{ opacity: !buildingId || !manual.item_id ? 0.6 : 1 }}>
                {t('save', lang)}
              </button>
              {manualSaved && <span style={{ color: '#4a8a63', fontSize: '13px' }}>{t('saveSuccess', lang)}</span>}
            </div>
          </form>
        </Card>
      )}

      <Card>
        <h3 style={{ marginBottom: '12px' }}>{t('aiHistory', lang)}</h3>
        {history.length === 0 ? (
          <div className="empty-state"><Sparkles size={40} /><p>{t('noAiResults', lang)}</p></div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('date', lang)}</th>
                <th>{t('severity', lang)}</th>
                <th>{t('detectedDefects', lang)}</th>
                <th>{t('confidence', lang)}</th>
              </tr>
            </thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>{new Date(h.created_at).toLocaleString(lang === 'ar' ? 'ar' : 'fr')}</td>
                  <td><StatusBadge status={h.severity} /></td>
                  <td>{h.detected_defects?.map(d => (lang === 'ar' ? d.type : d.type_fr)).join('، ') || '—'}</td>
                  <td>{Math.round((h.confidence || 0) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
