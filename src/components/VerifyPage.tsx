import { useEffect, useState } from 'react';
import { ShieldCheck, ShieldX, FileText, Building2, UserCheck } from 'lucide-react';

interface VerifyDefect {
  id: string; type: string; severity: string; description: string; location: string;
}
interface VerifyData {
  report_id: string; title: string; status: string; version: number;
  signed_at: string | null; signature_data: string | null; has_newer_version: boolean;
  engineer_name: string | null; building_name: string; building_city: string;
  building_address: string; defects: VerifyDefect[];
}

export function VerifyPage({ token }: { token: string }) {
  const [data, setData] = useState<VerifyData | null | 'notfound'>(null);

  useEffect(() => {
    (async () => {
      const { data: rpcData, error } = await (supabasePublicRpc as any)(token);
      setData(error ? 'notfound' : (rpcData as VerifyData | null) ?? 'notfound');
    })();
  }, [token]);

  if (data === null) return <div className="loading-screen"><span className="spinner" /></div>;

  if (data === 'notfound') {
    return (
      <div className="verify-page" dir="rtl">
        <div className="verify-card"><ShieldX size={48} color="#c0392b" />
          <h2>رمز التحقق غير صالح</h2>
          <p>هذا الرمز غير موجود أو التقرير غير مصادق عليه.</p>
        </div>
      </div>
    );
  }

  const valid = data.status === 'signed';
  const updated = data.has_newer_version;

  return (
    <div className="verify-page" dir="rtl">
      <div className="verify-card">
        <header className="verify-head">
          <h1>BinaScan</h1>
          <span>صفحة التحقق من التقارير</span>
        </header>

        <div className={`verify-banner ${valid ? (updated ? 'warn' : 'ok') : 'bad'}`}>
          <ShieldCheck size={22} />
          <div>
            <strong>{valid ? (updated ? 'Mis à jour — تم تحديث التقرير وتوجد نسخة أحدث' : "VALIDÉ PAR L'INGÉNIEUR — تقرير مصادق عليه") : 'Révoqué / Non validé — تقرير غير مصادق'}</strong>
          </div>
        </div>

        <h3><FileText size={15} /> التقرير</h3>
        <table className="verify-table">
          <tbody>
            <tr><td>رقم التقرير</td><td>{data.report_id.slice(0, 8).toUpperCase()}</td></tr>
            <tr><td>العنوان</td><td>{data.title}</td></tr>
            <tr><td>الحالة</td><td>{data.status === 'signed' ? 'مصادق عليه' : data.status === 'rejected' ? 'مرفوض' : data.status === 'modification_requested' ? 'طلب تعديل' : data.status}</td></tr>
            <tr><td>الإصدار</td><td>v{data.version}</td></tr>
          </tbody>
        </table>

        <h3><Building2 size={15} /> المبنى</h3>
        <table className="verify-table">
          <tbody>
            <tr><td>الاسم</td><td>{data.building_name}</td></tr>
            <tr><td>المدينة</td><td>{data.building_city || '—'}</td></tr>
            <tr><td>العنوان</td><td>{data.building_address || '—'}</td></tr>
          </tbody>
        </table>

        <h3><UserCheck size={15} /> المصادقة الهندسية</h3>
        <table className="verify-table">
          <tbody>
            <tr><td>المهندس</td><td>{data.engineer_name || '—'}</td></tr>
            <tr><td>تاريخ المصادقة</td><td>{data.signed_at ? new Date(data.signed_at).toLocaleString('ar') : '—'}</td></tr>
          </tbody>
        </table>
        {data.signature_data && (
          <div className="verify-sign">
            <span>توقيع المهندس:</span>
            <img src={data.signature_data} alt="توقيع المهندس" style={{ maxHeight: 60, background: '#fff' }} />
          </div>
        )}

        <h3>الأضرار ({data.defects.length})</h3>
        {data.defects.map(d => (
          <div key={d.id} className="verify-defect">
            <strong>{d.type}</strong>
            <span>الخطورة: {d.severity}</span>
            {d.location && <small>{d.location}</small>}
            {d.description && <p>{d.description}</p>}
          </div>
        ))}

        <footer>تُجلب حالة المصادقة مباشرة من قاعدة بيانات BinaScan عند فتح الصفحة.</footer>
      </div>
    </div>
  );
}

// supabase client is created for authenticated app; verification uses anon key
import { createClient } from '@supabase/supabase-js';
function supabasePublicRpc(token: string) {
  const url = import.meta.env.VITE_SUPABASE_URL as string;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  return createClient(url, key).rpc('verify_report_token', { p_token: token });
}
