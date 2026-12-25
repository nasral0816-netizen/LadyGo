import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const normalizeRussianPhone = (value: unknown) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))) {
    return digits.slice(1);
  }
  return digits.length === 10 ? digits : "";
};

// Prefer the established profile when old data contains duplicate phone rows.
// Password validation is still performed by Supabase Auth for the selected
// account; no password is read from the database or stored by this function.
const profilePriority = (profile: any) => {
  if (profile?.is_super_admin === true) return 300;
  if (profile?.role === "admin") return 200;
  if (profile?.role === "driver") return 100;
  return 0;
};

const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

function allowAttempt(key: string) {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.count >= MAX_ATTEMPTS) return false;
  current.count += 1;
  return true;
}

function sessionPayload(session: any) {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: session.expires_in,
    token_type: session.token_type,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Метод не поддерживается." }, 405);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Некорректный запрос." }, 400);
  }

  const phoneDigits = normalizeRussianPhone(body?.phone);
  const password = typeof body?.password === "string" ? body.password : "";
  if (phoneDigits.length !== 10 || password.length < 6 || password.length > 128) {
    return json({ error: "Проверьте номер телефона и пароль." }, 400);
  }

  const ip = req.headers.get("cf-connecting-ip")
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  const rateKey = ip + ":" + phoneDigits;
  if (!allowAttempt(rateKey)) {
    return json({ error: "Слишком много попыток. Попробуйте позже." }, 429);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Phone login is missing required server environment configuration.");
    return json({ error: "Сервис входа временно недоступен." }, 503);
  }

  const service = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  try {
    // All candidate lookup stays on the server. Phone numbers are normalized
    // before comparing, so +7, 7, 8 and national 10-digit formats are equal.
    const { data: profiles, error: profileError } = await service
      .from("profiles")
      .select("id, phone, role, is_super_admin, created_at")
      .not("phone", "is", null)
      .range(0, 1999);

    if (profileError) throw profileError;

    const matchingProfiles = (profiles || [])
      .filter((profile: any) => normalizeRussianPhone(profile.phone) === phoneDigits)
      .sort((a: any, b: any) =>
        profilePriority(b) - profilePriority(a)
        || String(a.created_at || "").localeCompare(String(b.created_at || ""))
        || String(a.id).localeCompare(String(b.id))
      );

    if (matchingProfiles.length > 12) {
      return json({ error: "Слишком много старых профилей с этим номером. Обратитесь в поддержку." }, 409);
    }

    // Test candidates in a deterministic order and stop at the first correct
    // password. This removes the old false ambiguity error when duplicate
    // profiles share a phone, without merging or deleting any user's data.
    for (const profile of matchingProfiles) {
      const { data: userResult, error: userError } = await service.auth.admin.getUserById(String(profile.id));
      if (userError || !userResult?.user) continue;

      const user = userResult.user;
      let session = null;

      if (user.email) {
        const candidate = createClient(supabaseUrl, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data, error } = await candidate.auth.signInWithPassword({
          email: user.email,
          password,
        });
        if (!error && data?.session) session = data.session;
      }

      // Support genuine phone-only Auth users too. Do not retry the same
      // phone identity for old email-backed profiles with no valid password.
      if (!session && !user.email && normalizeRussianPhone(user.phone) === phoneDigits) {
        const phoneClient = createClient(supabaseUrl, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data, error } = await phoneClient.auth.signInWithPassword({
          phone: "+7" + phoneDigits,
          password,
        });
        if (!error && data?.session) session = data.session;
      }

      if (session) {
        attempts.delete(rateKey);
        return json(sessionPayload(session));
      }
    }

    return json({ error: "Номер телефона или пароль указаны неверно." }, 401);
  } catch (error) {
    console.error("LadyGo phone login failed:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Не удалось выполнить вход. Проверьте подключение и повторите попытку." }, 502);
  }
});
