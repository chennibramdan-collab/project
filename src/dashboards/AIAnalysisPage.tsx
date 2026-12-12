import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../lib/auth';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import type { Building, AIAnalysis } from '../lib/supabase';
import { PageHeader, Card, StatusBadge } from '../components/Layout';
import { ScanLine, Upload, Sparkles, Image as ImageIcon, AlertTriangle } from 'lucide-react';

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
        setError(t('errorOccurred', lang));
      } else {
        setResult(json.analysis);
        loadHistory();
      }
    } catch {
      setError(t('errorOccurred', lang));
    }
    setAnalyzing(false);
  }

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
