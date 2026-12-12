import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AnalysisRequest {
  photoUrl: string;
  buildingId?: string;
}

interface DetectedDefect {
  type: string;
  type_fr: string;
  confidence: number;
  location: string;
  severity: "low" | "medium" | "high";
}

const GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

interface TaxonomyItem { category_fr: string; category_ar: string; name_fr: string; name_ar: string; }

function buildInspectionPrompt(taxonomy: TaxonomyItem[]): string {
  const byCategory = new Map<string, { ar: string; items: string[] }>();
  for (const t of taxonomy) {
    const key = t.category_fr;
    if (!byCategory.has(key)) byCategory.set(key, { ar: t.category_ar, items: [] });
    byCategory.get(key)!.items.push(`- "${t.name_fr}" / "${t.name_ar}"`);
  }
  let taxonomyText = "";
  for (const [catFr, val] of byCategory) {
    taxonomyText += `\n## ${catFr} / ${val.ar}\n${val.items.join("\n")}\n`;
  }
  return `Tu es un expert en inspection de bâtiments (ingénieur génie civil). Analyse cette photo de bâtiment et identifie TOUS les défauts visibles: fissures (structurelles ou superficielles), humidité/infiltrations d'eau, corrosion/rouille sur armatures, dégradation des matériaux (béton effrité, enduit abîmé), déformations de structure, moisissures, dégâts de peinture/enduit liés à l'humidité.

CLASSIFICATION OBLIGATOIRE — utilise la taxonomie officielle "Pathologies et désordres des structures" ci-dessous. Pour CHAQUE défaut détecté, tu dois reprendre EXACTEMENT le couple (name_fr, name_ar) d'une entrée de cette taxonomie, sans reformuler. Choisis d'abord la catégorie de l'élément, puis l'élément le plus proche du désordre observé sur la photo. Si vraiment aucun élément ne correspond, choisis l'élément le plus proche sémantiquement.

=== TAXONOMIE ===${taxonomyText}
=== FIN TAXONOMIE ===

Réponds UNIQUEMENT avec un objet JSON valide (sans markdown), avec cette structure exacte:
{
  "defects": [
    {
      "type": "name_ar exact de la taxonomie (en arabe)",
      "type_fr": "name_fr exact de la taxonomie (en français)",
      "confidence": nombre entre 0 et 1,
      "location": "emplacement dans le bâtiment en arabe",
      "severity": "low" | "medium" | "high"
    }
  ],
  "severity": "low" | "medium" | "high" | "critical",
  "confidence": nombre entre 0 et 1 (confiance globale),
  "summary": "résumé en arabe (2-3 phrases)",
  "summary_fr": "résumé en français (2-3 phrases)"
}

Si aucun défaut n'est visible, renvoie "defects": [] avec severity "low" et un summary expliquant qu'aucun défaut apparent n'a été détecté.
Sois précis et technique: distingue fissures capillaires, fissures diagonales (danger structurel), remontées capillaires, infiltrations de toiture, etc.`;
}

function extractJson(text: string): any {
  let cleaned = text.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON in model response");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function normalizeDefects(raw: any): DetectedDefect[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d: any) => d && typeof d.type === "string" && d.type.trim() !== "")
    .map((d: any) => {
      const sev = String(d.severity || "low").toLowerCase();
      return {
        type: String(d.type),
        type_fr: String(d.type_fr || d.type),
        confidence: Math.max(0, Math.min(1, Number(d.confidence) || 0.7)),
        location: String(d.location || "—"),
        severity: (sev === "high" || sev === "medium" ? sev : "low") as "low" | "medium" | "high",
      };
    });
}

const allowedSeverity = new Set(["low", "medium", "high", "critical"]);
function normalizeOverallSeverity(raw: string): "low" | "medium" | "high" | "critical" {
  const sev = String(raw || "low").toLowerCase();
  return (allowedSeverity.has(sev) ? sev : "low") as "low" | "medium" | "high" | "critical";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { photoUrl, buildingId } = (await req.json()) as AnalysisRequest;

    if (!photoUrl) {
      return new Response(
        JSON.stringify({ error: "photoUrl is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Read the Gemini API key from the app_secrets table
    const { data: secretRow, error: secretError } = await supabase
      .from("app_secrets")
      .select("value")
      .eq("name", "gemini_api_key")
      .maybeSingle();

    if (secretError || !secretRow?.value) {
      console.error("Secret lookup failed:", secretError?.message);
      return new Response(
        JSON.stringify({ success: false, error: "ai_not_configured" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const apiKey = secretRow.value;

    // Load the official pathology taxonomy to force exact classification
    const { data: taxonomyRows, error: taxonomyError } = await supabase
      .from("pathology_items")
      .select("name_ar, name_fr, category_id, defect_categories(name_ar, name_fr)");
    if (taxonomyError || !taxonomyRows || taxonomyRows.length === 0) {
      console.error("Taxonomy load failed:", taxonomyError?.message);
      return new Response(
        JSON.stringify({ success: false, error: "taxonomy_unavailable" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const taxonomy: TaxonomyItem[] = (taxonomyRows as any[]).map((r) => ({
      category_fr: r.defect_categories?.name_fr || "",
      category_ar: r.defect_categories?.name_ar || "",
      name_fr: r.name_fr,
      name_ar: r.name_ar,
    }));
    const INSPECTION_PROMPT = buildInspectionPrompt(taxonomy);

    // Decode the image
    let imageBase64 = "";
    let mimeType = "image/jpeg";
    if (photoUrl.startsWith("data:image")) {
      const header = photoUrl.slice(5, photoUrl.indexOf(";"));
      if (header.includes("/")) mimeType = header.split("/")[1];
      imageBase64 = photoUrl.split(",")[1] || "";
    } else {
      const imgResp = await fetch(photoUrl);
      if (!imgResp.ok) {
        return new Response(
          JSON.stringify({ error: "Failed to fetch image" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const contentType = imgResp.headers.get("content-type") || "image/jpeg";
      if (contentType.includes("/")) mimeType = contentType.split("/")[1];
      const imgBuf = new Uint8Array(await imgResp.arrayBuffer());
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < imgBuf.length; i += chunk) {
        binary += String.fromCharCode(...imgBuf.subarray(i, i + chunk));
      }
      imageBase64 = btoa(binary);
    }

    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: "Empty image payload" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Call the real Gemini vision model
    const geminiResp = await fetch(
      `${GEMINI_ENDPOINT}/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: INSPECTION_PROMPT },
                { inline_data: { mime_type: `image/${mimeType}`, data: imageBase64 } },
              ],
            },
          ],
          generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
        }),
      }
    );

    if (!geminiResp.ok) {
      const errText = await geminiResp.text();
      console.error("Gemini API error:", geminiResp.status, errText.slice(0, 500));
      return new Response(
        JSON.stringify({ success: false, error: "ai_request_failed", detail: errText.slice(0, 500), status: geminiResp.status }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const geminiJson = await geminiResp.json();
    const candidateText: string | undefined =
      geminiJson?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || undefined;

    if (!candidateText) {
      console.error("Empty Gemini candidates:", JSON.stringify(geminiJson).slice(0, 500));
      return new Response(
        JSON.stringify({ success: false, error: "ai_empty_response" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parsed = extractJson(candidateText);
    const defects = normalizeDefects(parsed.defects);
    const overallSeverity = normalizeOverallSeverity(String(parsed.severity || "low"));
    const overallConfidence = Math.max(0, Math.min(1, Number(parsed.confidence) || 0.7));
    const summaryAr = String(parsed.summary || "تم تحليل الصورة.");
    const summaryFr = String(parsed.summary_fr || parsed.summary || "Photo analysée.");

    // Identify the calling user from their access token
    const authHeader = req.headers.get("Authorization");
    let userId: string | null = null;
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: userData } = await supabase.auth.getUser(token);
      userId = userData.user?.id || null;
    }

    // Persist the analysis
    let savedAnalysis: any = null;
    if (userId) {
      const { data, error } = await supabase
        .from("ai_analysis")
        .insert({
          building_id: buildingId || null,
          photo_url: photoUrl.startsWith("data:") ? "uploaded_photo" : photoUrl,
          analysis_result: { model: GEMINI_MODEL, defectCount: defects.length },
          detected_defects: defects,
          severity: overallSeverity,
          confidence: overallConfidence,
          summary: summaryAr,
          summary_fr: summaryFr,
          status: "completed",
          created_by: userId,
        })
        .select()
        .single();
      if (!error) savedAnalysis = data;
      else console.error("Failed to save analysis:", error.message);
    }

    return new Response(
      JSON.stringify({
        success: true,
        analysis: {
          id: savedAnalysis?.id,
          defects,
          severity: overallSeverity,
          confidence: overallConfidence,
          summary: summaryAr,
          summary_fr: summaryFr,
          building_id: buildingId || null,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Analysis error:", err);
    return new Response(
      JSON.stringify({ success: false, error: "Analysis failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
// redeploy marker: reads gemini key from app_secrets table
