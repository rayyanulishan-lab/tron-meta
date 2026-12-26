import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const MODEL = "openai/gpt-6-astra";
const BUCKET = "kyc-documents";
const DOCUMENT_TYPES = ["nid", "passport", "driving_license", "visa"] as const;
type DocumentType = typeof DOCUMENT_TYPES[number];
type ImageKind = "front" | "back" | "selfie";

type Finding = {
  kind: ImageKind;
  passed: boolean;
  blurry: boolean;
  cropped: boolean;
  unreadable: boolean;
  glare_or_lighting: boolean;
  wrong_image: boolean;
  message: string;
};

type QualityReport = {
  passed: boolean;
  missing: string[];
  summary: string;
  findings: Finding[];
};

const json = (body: unknown, status = 200, runId?: string) => new Response(JSON.stringify(body), {
  status,
  headers: {
    ...corsHeaders,
    "Content-Type": "application/json",
    "Access-Control-Expose-Headers": "X-Lovable-AIG-Run-ID",
    ...(runId ? { "X-Lovable-AIG-Run-ID": runId } : {}),
  },
});

function safeMessage(value: unknown, fallback: string) {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  if (typeof record.message === "string" && record.message.trim()) return record.message;
  if (record.error && typeof record.error === "object") {
    const message = (record.error as Record<string, unknown>).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeReport(value: unknown, requiredKinds: ImageKind[]): QualityReport | null {
  if (!isRecord(value) || !Array.isArray(value.findings) || !Array.isArray(value.missing)) return null;
  const findings: Finding[] = [];
  for (const item of value.findings) {
    if (!isRecord(item) || !requiredKinds.includes(item.kind as ImageKind)) continue;
    findings.push({
      kind: item.kind as ImageKind,
      passed: item.passed === true,
      blurry: item.blurry === true,
      cropped: item.cropped === true,
      unreadable: item.unreadable === true,
      glare_or_lighting: item.glare_or_lighting === true,
      wrong_image: item.wrong_image === true,
      message: typeof item.message === "string" ? item.message.slice(0, 300) : "Photo quality could not be confirmed.",
    });
  }
  if (findings.length !== requiredKinds.length || requiredKinds.some((kind) => !findings.some((item) => item.kind === kind))) return null;
  const missing = value.missing.filter((item): item is string => typeof item === "string").slice(0, 3);
  return {
    passed: value.passed === true && missing.length === 0 && findings.every((item) => item.passed),
    missing,
    summary: typeof value.summary === "string" ? value.summary.slice(0, 500) : "Image quality review completed.",
    findings,
  };
}

async function callGateway(apiKey: string, input: unknown[], incomingRunId?: string) {
  let lastError = "AI quality check is temporarily unavailable.";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
        ...(incomingRunId ? { "X-Lovable-AIG-Run-ID": incomingRunId } : {}),
      },
      body: JSON.stringify({
        model: MODEL,
        stream: true,
        reasoning: { effort: "medium", summary: "auto" },
        include: ["reasoning.encrypted_content"],
        input,
        text: {
          format: {
            type: "json_schema",
            name: "kyc_image_quality",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              properties: {
                passed: { type: "boolean" },
                missing: { type: "array", items: { type: "string" } },
                summary: { type: "string" },
                findings: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                      kind: { type: "string", enum: ["front", "back", "selfie"] },
                      passed: { type: "boolean" },
                      blurry: { type: "boolean" },
                      cropped: { type: "boolean" },
                      unreadable: { type: "boolean" },
                      glare_or_lighting: { type: "boolean" },
                      wrong_image: { type: "boolean" },
                      message: { type: "string" },
                    },
                    required: ["kind", "passed", "blurry", "cropped", "unreadable", "glare_or_lighting", "wrong_image", "message"],
                  },
                },
              },
              required: ["passed", "missing", "summary", "findings"],
            },
          },
        },
      }),
    });

    const runId = response.headers.get("X-Lovable-AIG-Run-ID") ?? incomingRunId;
    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      lastError = safeMessage(errorBody, `AI quality check failed (${response.status}).`);
      if (response.status !== 429 && response.status < 500) return { error: lastError, status: response.status, runId };
      if (attempt === 2) return { error: lastError, status: response.status, runId };
      const retryAfter = Number(response.headers.get("Retry-After"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : (2 ** attempt) * 700 + Math.random() * 300;
      await new Promise((resolve) => setTimeout(resolve, delay));
      continue;
    }

    if (!response.body) return { error: "AI quality check returned no result.", status: 502, runId };
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let output = "";
    let refusal = "";
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      buffer += decoder.decode(part.value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const event of events) {
        for (const line of event.split("\n")) {
          if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
          const parsed = JSON.parse(line.slice(6)) as Record<string, unknown>;
          if (parsed.type === "response.output_text.delta" && typeof parsed.delta === "string") output += parsed.delta;
          if (parsed.type === "response.refusal.delta" && typeof parsed.delta === "string") refusal += parsed.delta;
          if (parsed.type === "error") return { error: safeMessage(parsed, "AI quality check failed."), status: 502, runId };
        }
      }
    }
    if (refusal.trim()) return { error: refusal.trim(), status: 403, runId };
    try {
      return { value: JSON.parse(output) as unknown, status: 200, runId };
    } catch {
      return { error: "AI quality check returned an invalid result.", status: 502, runId };
    }
  }
  return { error: lastError, status: 502, runId: incomingRunId };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const apiKey = Deno.env.get("LOVABLE_API_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey || !apiKey) return json({ error: "KYC verification service is not configured." }, 500);

  const authorization = req.headers.get("Authorization") ?? "";
  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return json({ error: "Please sign in again." }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const id = typeof body.id === "string" ? body.id : "";
  const documentType = typeof body.document_type === "string" ? body.document_type as DocumentType : "" as DocumentType;
  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const documentNumber = typeof body.document_number === "string" ? body.document_number.trim() : "";
  const dateOfBirth = typeof body.date_of_birth === "string" ? body.date_of_birth : "";
  const country = typeof body.country === "string" ? body.country.trim() : "";
  const paths = isRecord(body.paths) ? body.paths : {};

  if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !DOCUMENT_TYPES.includes(documentType) || fullName.length < 2 || fullName.length > 100 || documentNumber.length < 4 || documentNumber.length > 30 || country.length < 2 || country.length > 60 || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    return json({ error: "Review your KYC details and try again." }, 400);
  }

  const requiredKinds: ImageKind[] = documentType === "passport" ? ["front", "selfie"] : ["front", "back", "selfie"];
  const expectedPrefix = `${user.id}/${id}/`;
  const normalizedPaths: Partial<Record<ImageKind, string>> = {};
  const missing: string[] = [];
  for (const kind of requiredKinds) {
    const path = typeof paths[kind] === "string" ? String(paths[kind]) : "";
    if (!path.startsWith(expectedPrefix) || path !== `${expectedPrefix}${kind}.jpg`) missing.push(kind);
    else normalizedPaths[kind] = path;
  }
  if (missing.length) return json({ passed: false, report: { passed: false, missing, summary: "Required photos are missing.", findings: [] } });

  const { data: existing } = await admin.from("kyc_submissions").select("id,status").eq("user_id", user.id).in("status", ["pending", "verified"]).maybeSingle();
  if (existing) return json({ error: existing.status === "verified" ? "Your account is already verified." : "A submission is already under review." }, 409);

  const content: Record<string, unknown>[] = [{
    type: "input_text",
    text: `Review these KYC images only for capture quality. Document type: ${documentType}. Required image labels: ${requiredKinds.join(", ")}. Be lenient: a tilted, rotated, angled or perspective-skewed photo is acceptable and must PASS as long as the whole document is inside the frame and the text is readable. Never set cropped=true for tilt, rotation or angle; set cropped=true only when part of the document is actually cut off by the frame edge. For front and back document images, fail only if genuinely blurry, text unreadable, part of the document cut off, severe glare hiding information, or clearly the wrong image for the label. For the selfie, require only one clear, well-lit, unobstructed full face looking roughly toward the camera; no identity document is required in the selfie. Never fail or flag the selfie because a document is not shown or held. Do not authenticate identity or compare personal details. Return exactly one finding per required label. Keep each message under 120 characters.`,
  }];

  for (const kind of requiredKinds) {
    const path = normalizedPaths[kind];
    if (!path) continue;
    const { data: file, error } = await admin.storage.from(BUCKET).download(path);
    if (error || !file || file.size === 0) return json({ passed: false, report: { passed: false, missing: [kind], summary: `${kind} photo is missing.`, findings: [] } });
    if (file.size > 8 * 1024 * 1024) return json({ error: `${kind} photo is too large to verify.` }, 400);
    const mediaType = file.type || "image/jpeg";
    if (!mediaType.startsWith("image/")) return json({ error: `${kind} is not a supported image.` }, 400);
    const dataUrl = `data:${mediaType};base64,${bytesToBase64(new Uint8Array(await file.arrayBuffer()))}`;
    content.push({ type: "input_text", text: `Image label: ${kind}` });
    content.push({ type: "input_image", image_url: dataUrl });
  }

  const gateway = await callGateway(apiKey, [{ role: "user", content }], req.headers.get("X-Lovable-AIG-Run-ID") ?? undefined);
  if (!("value" in gateway)) return json({ error: gateway.error }, gateway.status, gateway.runId);
  const report = normalizeReport(gateway.value, requiredKinds);
  if (!report) return json({ error: "AI quality check returned an incomplete result." }, 502, gateway.runId);
  if (!report.passed) return json({ passed: false, report }, 200, gateway.runId);

  const { data: submission, error: insertError } = await admin.from("kyc_submissions").insert({
    id,
    user_id: user.id,
    document_type: documentType,
    document_number: documentNumber,
    full_name: fullName,
    date_of_birth: dateOfBirth,
    country,
    front_path: normalizedPaths.front,
    back_path: normalizedPaths.back ?? null,
    selfie_path: normalizedPaths.selfie,
    status: "pending",
    ai_quality_report: report,
    ai_checked_at: new Date().toISOString(),
    ai_model: MODEL,
  }).select("id,status").single();
  if (insertError) return json({ error: insertError.message }, insertError.code === "23505" ? 409 : 500, gateway.runId);
  return json({ passed: true, report, submission }, 200, gateway.runId);
});