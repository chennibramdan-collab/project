import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const testUsers = [
      { email: "particulier@test.com", password: "BinaScan2026!", full_name: "أحمد بن علي", role: "particulier", lang: "ar" },
      { email: "technicien@test.com", password: "BinaScan2026!", full_name: "محمد العتيقي", role: "technicien", lang: "ar" },
      { email: "ingenieur@test.com", password: "BinaScan2026!", full_name: "سارة المنصوري", role: "ingenieur", lang: "ar" },
      { email: "gestionnaire@test.com", password: "BinaScan2026!", full_name: "كريم بن صالح", role: "gestionnaire", lang: "ar" },
      { email: "entreprise@test.com", password: "BinaScan2026!", full_name: "شركة البناء الحديث", role: "entreprise", lang: "ar" },
      { email: "admin@test.com", password: "BinaScan2026!", full_name: "Admin Super", role: "admin", lang: "ar" },
    ];

    const results: Record<string, string> = {};
    const userIds: Record<string, string> = {};

    for (const u of testUsers) {
      const { data: existing } = await supabase.auth.admin.listUsers();
      const found = existing.users.find((eu: any) => eu.email === u.email);
      if (found) {
        results[u.email] = "already exists";
        userIds[u.email] = found.id;
        continue;
      }
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
        user_metadata: { full_name: u.full_name, role: u.role, language: u.lang },
      });
      if (error) {
        results[u.email] = `error: ${error.message}`;
        continue;
      }
      results[u.email] = `created: ${data.user.id}`;
      userIds[u.email] = data.user.id;
    }

    const orgId = "b1111111-1111-1111-1111-111111111111";
    const pId = userIds["particulier@test.com"];
    const tId = userIds["technicien@test.com"];
    const iId = userIds["ingenieur@test.com"];
    const gId = userIds["gestionnaire@test.com"];
    const eId = userIds["entreprise@test.com"];

    if (!pId || !tId || !iId || !gId || !eId) {
      return new Response(JSON.stringify({ error: "Missing user IDs", results, userIds }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update profiles with roles and org
    await supabase.from("profiles").update({ role: "admin", full_name: "Admin Super", language: "ar", active: true }).eq("id", userIds["admin@test.com"]);
    await supabase.from("profiles").update({ role: "particulier", full_name: "أحمد بن علي", language: "ar", active: true }).eq("id", pId);
    await supabase.from("profiles").update({ role: "technicien", full_name: "محمد العتيقي", language: "ar", organization_id: orgId, active: true }).eq("id", tId);
    await supabase.from("profiles").update({ role: "ingenieur", full_name: "سارة المنصوري", language: "ar", organization_id: orgId, active: true }).eq("id", iId);
    await supabase.from("profiles").update({ role: "gestionnaire", full_name: "كريم بن صالح", language: "ar", organization_id: orgId, active: true }).eq("id", gId);
    await supabase.from("profiles").update({ role: "entreprise", full_name: "شركة البناء الحديث", language: "ar", active: true }).eq("id", eId);

    // Create organization
    const { data: existingOrg } = await supabase.from("organizations").select("id").eq("id", orgId).maybeSingle();
    if (!existingOrg) {
      await supabase.from("organizations").insert({
        id: orgId,
        name: "شركة الإسكان الحديث",
        type: "immobilier",
        address: "شارع الحبيب بورقيبة، تونس",
        phone: "+216 71 123 456",
        created_by: gId,
      });
    }

    // Get building types and defect categories
    const { data: bt } = await supabase.from("building_types").select("id, name_ar").limit(6);
    const { data: dc } = await supabase.from("defect_categories").select("id, name_ar").limit(5);
    const residentialType = bt?.find((b: any) => b.name_ar === "سكني")?.id;
    const adminType = bt?.find((b: any) => b.name_ar === "إداري")?.id;
    const commercialType = bt?.find((b: any) => b.name_ar === "تجاري")?.id;
    const crackCat = dc?.find((d: any) => d.name_ar === "تشققات")?.id;
    const moistureCat = dc?.find((d: any) => d.name_ar === "رطوبة")?.id;
    const deteriorationCat = dc?.find((d: any) => d.name_ar === "تدهور مواد")?.id;
    const deformationCat = dc?.find((d: any) => d.name_ar === "تشوهات مرئية")?.id;

    // Buildings
    const buildings = [
      { id: "c1111111-1111-1111-1111-111111111111", name: "فيلا النور", type_id: residentialType, address: "حي النور، شارع 12", city: "تونس", floors: 2, year_built: 2010, owner_id: pId, organization_id: null, status: "stable" },
      { id: "c2222222-2222-2222-2222-222222222222", name: "عمارة السلام", type_id: residentialType, address: "شارع السلام، حي الزهور", city: "صفاقس", floors: 5, year_built: 1998, owner_id: pId, organization_id: null, status: "monitoring" },
      { id: "c3333333-3333-3333-3333-333333333333", name: "مبنى الإدارة المركزية", type_id: adminType, address: "وسط المدينة، شارع بورقيبة", city: "تونس", floors: 8, year_built: 1995, owner_id: null, organization_id: orgId, status: "monitoring" },
      { id: "c4444444-4444-4444-4444-444444444444", name: "مجمع المحلات التجارية", type_id: commercialType, address: "طريق المطار", city: "تونس", floors: 3, year_built: 2005, owner_id: null, organization_id: orgId, status: "critical" },
    ];

    for (const b of buildings) {
      const { data: eb } = await supabase.from("buildings").select("id").eq("id", b.id).maybeSingle();
      if (!eb) await supabase.from("buildings").insert(b);
    }

    // Defects
    const defects = [
      { id: "d1111111-1111-1111-1111-111111111111", building_id: "c1111111-1111-1111-1111-111111111111", type: "شق في الجدار", category_id: crackCat, category_name: "تشققات", location: "الطابق الأرضي - الجدار الشمالي", description: "شق طولي بارز في الجدار مع علامات رطوبة", priority: "high", status: "pending", declared_by: pId },
      { id: "d2222222-2222-2222-2222-222222222222", building_id: "c2222222-2222-2222-2222-222222222222", type: "تسرب مياه من السقف", category_id: moistureCat, category_name: "رطوبة", location: "الطابق الثالث - الشقة 302", description: "تسرب مستمر من السقف خلال فصل الأمطار", priority: "medium", status: "assigned", declared_by: pId },
      { id: "d3333333-3333-3333-3333-333333333333", building_id: "c3333333-3333-3333-3333-333333333333", type: "تشوه في الهيكل الخرساني", category_id: deformationCat, category_name: "تشوهات مرئية", location: "الطابق الخامس - العمود الحامل", description: "تشوه واضح في العمود الخرساني مع تشققات هيكلية", priority: "high", status: "in_progress", declared_by: gId },
      { id: "d4444444-4444-4444-4444-444444444444", building_id: "c4444444-4444-4444-4444-444444444444", type: "تدهور الواجهة الخارجية", category_id: deteriorationCat, category_name: "تدهور مواد", location: "الواجهة الرئيسية", description: "تقشير وسقوط أجزاء من الواجهة الخارجية للمجمع", priority: "medium", status: "pending", declared_by: gId },
      { id: "d5555555-5555-5555-5555-555555555555", building_id: "c2222222-2222-2222-2222-222222222222", type: "صدأ في حديد التسليح", category_id: deteriorationCat, category_name: "تدهور مواد", location: "الطابق الأول - البلاطة", description: "صدأ ظاهر في حديد التسليح بسبب الرطوبة", priority: "high", status: "pending", declared_by: pId },
    ];

    for (const d of defects) {
      const { data: ed } = await supabase.from("defects").select("id").eq("id", d.id).maybeSingle();
      if (!ed) await supabase.from("defects").insert(d);
    }

    // Inspections
    const inspections = [
      { id: "e1111111-1111-1111-1111-111111111111", building_id: "c2222222-2222-2222-2222-222222222222", defect_id: "d2222222-2222-2222-2222-222222222222", assigned_to: tId, assigned_by: gId, status: "completed", scheduled_date: "2026-11-20", completed_date: "2026-11-22", notes: "تمت المعاينة بنجاح. التسريب ناتج عن تلف في العزل المائي للسقف." },
      { id: "e2222222-2222-2222-2222-222222222222", building_id: "c3333333-3333-3333-3333-333333333333", defect_id: "d3333333-3333-3333-3333-333333333333", assigned_to: tId, assigned_by: gId, status: "in_progress", scheduled_date: "2026-11-25", completed_date: null, notes: "المعاينة جارية. تم رصد تشوه خطير في العمود الحامل." },
      { id: "e3333333-3333-3333-3333-333333333333", building_id: "c1111111-1111-1111-1111-111111111111", defect_id: "d1111111-1111-1111-1111-111111111111", assigned_to: tId, assigned_by: gId, status: "assigned", scheduled_date: "2026-11-28", completed_date: null, notes: "" },
    ];

    for (const insp of inspections) {
      const { data: ei } = await supabase.from("inspections").select("id").eq("id", insp.id).maybeSingle();
      if (!ei) await supabase.from("inspections").insert(insp);
    }

    // Link defects to inspections
    await supabase.from("defects").update({ inspection_id: "e1111111-1111-1111-1111-111111111111" }).eq("id", "d2222222-2222-2222-2222-222222222222");
    await supabase.from("defects").update({ inspection_id: "e2222222-2222-2222-2222-222222222222" }).eq("id", "d3333333-3333-3333-3333-333333333333");

    // Inspection measurements
    const measurements = [
      { id: "f1111111-1111-1111-1111-111111111111", inspection_id: "e1111111-1111-1111-1111-111111111111", label: "قياس الرطوبة", value: "85", unit: "%", observation: "نسبة رطوبة مرتفعة جداً فوق الحد المسموح", created_by: tId },
      { id: "f2222222-2222-2222-2222-222222222222", inspection_id: "e1111111-1111-1111-1111-111111111111", label: "عرض الشق", value: "3.5", unit: "مم", observation: "شق هيكلي يتطلب تدخلاً عاجلاً", created_by: tId },
    ];

    for (const m of measurements) {
      const { data: em } = await supabase.from("inspection_measurements").select("id").eq("id", m.id).maybeSingle();
      if (!em) await supabase.from("inspection_measurements").insert(m);
    }

    // Reports
    const reports = [
      { id: "a111111a-1111-1111-1111-111111111111", defect_id: "d2222222-2222-2222-2222-222222222222", inspection_id: "e1111111-1111-1111-1111-111111111111", building_id: "c2222222-2222-2222-2222-222222222222", title: "تقرير معاينة - تسرب مياه عمارة السلام", summary: "تمت معاينة تسرب المياه في الطابق الثالث من عمارة السلام.", professional_opinion: "الحالة تتطلب تدخلاً عاجلاً لإصلاح العزل المائي.", recommendation: "1. إصلاح العزل المائي للسقف\n2. سد الشق الهيكلي\n3. إعادة قياس الرطوبة", status: "signed", created_by: iId, signed_by: iId, signed_at: "2026-11-23T10:00:00Z" },
      { id: "a222222a-2222-2222-2222-222222222222", defect_id: "d3333333-3333-3333-3333-333333333333", inspection_id: "e2222222-2222-2222-2222-222222222222", building_id: "c3333333-3333-3333-3333-333333333333", title: "تقرير معاينة - تشوه الهيكل الخرساني", summary: "المعاينة جارية للتشوه في العمود الحامل بالطابق الخامس.", professional_opinion: "بحاجة إلى معاينة مكملة واختبار مقاومة الخرسانة.", recommendation: "1. إجراء اختبار مقاومة الخرسانة\n2. تركيب دعامات مؤقتة", status: "draft", created_by: iId, signed_by: null, signed_at: null },
      { id: "a333333a-3333-3333-3333-333333333333", defect_id: "d1111111-1111-1111-1111-111111111111", inspection_id: null, building_id: "c1111111-1111-1111-1111-111111111111", title: "تقرير أولي - شق في جدار فيلا النور", summary: "تم رصد شق طولي في الجدار الشمالي للفيلا.", professional_opinion: "يُنصح بإجراء معاينة فنية لتحديد عمق الشق.", recommendation: "1. معاينة فنية للشق\n2. تركيب أجهزة قياس الحركة", status: "pending_review", created_by: iId, signed_by: null, signed_at: null },
    ];

    for (const r of reports) {
      const { data: er } = await supabase.from("reports").select("id").eq("id", r.id).maybeSingle();
      if (!er) await supabase.from("reports").insert(r);
    }

    // Corrections
    const corrections = [
      { id: "a111111b-1111-1111-1111-111111111111", defect_id: "d2222222-2222-2222-2222-222222222222", company_id: eId, description: "إصلاح العزل المائي للسقف وسد الشق الهيكلي في عمارة السلام", status: "in_progress", started_at: "2026-11-24T08:00:00Z", completed_at: null },
      { id: "a222222b-2222-2222-2222-222222222222", defect_id: "d5555555-5555-5555-5555-555555555555", company_id: eId, description: "معالجة صدأ حديد التسليح في عمارة السلام", status: "pending", started_at: null, completed_at: null },
      { id: "a333333b-3333-3333-3333-333333333333", defect_id: "d4444444-4444-4444-4444-444444444444", company_id: eId, description: "تجديد الواجهة الخارجية لمجمع المحلات التجارية", status: "completed", started_at: "2026-11-15T08:00:00Z", completed_at: "2026-11-20T16:00:00Z" },
    ];

    for (const c of corrections) {
      const { data: ec } = await supabase.from("corrections").select("id").eq("id", c.id).maybeSingle();
      if (!ec) await supabase.from("corrections").insert(c);
    }

    // Audit log
    const adminId = userIds["admin@test.com"];
    const auditEntries = [
      { id: "a111111c-1111-1111-1111-111111111111", user_id: adminId, action: "create_user", entity_type: "profiles", entity_id: tId, details: { role: "technicien", email: "technicien@test.com" } },
      { id: "a222222c-2222-2222-2222-222222222222", user_id: adminId, action: "set_role", entity_type: "profiles", entity_id: iId, details: { role: "ingenieur" } },
      { id: "a333333c-3333-3333-3333-333333333333", user_id: gId, action: "create_inspection", entity_type: "inspections", entity_id: "e2222222-2222-2222-2222-222222222222", details: { building: "مبنى الإدارة المركزية" } },
      { id: "a444444c-4444-4444-4444-444444444444", user_id: iId, action: "sign_report", entity_type: "reports", entity_id: "a111111a-1111-1111-1111-111111111111", details: { title: "تقرير معاينة - تسرب مياه عمارة السلام" } },
      { id: "a555555c-5555-5555-5555-555555555555", user_id: pId, action: "declare_defect", entity_type: "defects", entity_id: "d1111111-1111-1111-1111-111111111111", details: { type: "شق في الجدار", priority: "high" } },
    ];

    for (const a of auditEntries) {
      const { data: ea } = await supabase.from("audit_log").select("id").eq("id", a.id).maybeSingle();
      if (!ea) await supabase.from("audit_log").insert(a);
    }

    return new Response(JSON.stringify({ success: true, results, userIds }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
