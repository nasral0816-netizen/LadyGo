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
    // Older LadyGo accounts saved the phone in profiles.phone and user metadata,
    // while Supabase Auth still used email/password. Resolve those accounts only
    // on the server and never send the email address back to the app.
    const { data: profiles, error: profileError } = await service
      .from("profiles")
      .select("id, phone")
      .not("phone", "is", null)
      .range(0, 1999);

    if (profileError) throw profileError;

    const matchingIds = [...new Set((profiles || [])
      .filter((profile: any) => normalizeRussianPhone(profile.phone) === phoneDigits)
      .map((profile: any) => String(profile.id)))];

    if (matchingIds.length > 12) {
      return json({ error: "Не удалось однозначно определить аккаунт. Обратитесь в поддержку." }, 409);
    }

    const matchedUsers: any[] = [];
    for (const userId of matchingIds) {
      const { data: userResult, error: userError } = await service.auth.admin.getUserById(userId);
      if (!userError && userResult?.user) matchedUsers.push(userResult.user);
    }

    // If Supabase already has a verified phone identity for this number, it is
    // authoritative. Never fall through to a different legacy account sharing
    // the same profile phone number.
    const phoneIdentityUsers = matchedUsers.filter(
      (user: any) => normalizeRussianPhone(user.phone) === phoneDigits
    );
    const targetUsers = phoneIdentityUsers.length ? phoneIdentityUsers : matchedUsers;
    const validSessions: any[] = [];

    for (const user of targetUsers) {
      if (!user.email) continue;
      const candidate = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await candidate.auth.signInWithPassword({
        email: user.email,
        password,
      });
      if (!error && data?.session) validSessions.push(data.session);
      if (validSessions.length > 1) break;
    }

    if (validSessions.length === 1) {
      attempts.delete(rateKey);
      return json(sessionPayload(validSessions[0]));
    }

    if (validSessions.length > 1) {
      return json({ error: "Этот номер связан с несколькими аккаунтами. Для защиты данных обратитесь в поддержку." }, 409);
    }

    // Phone-only Supabase identities may not have an email address.
    if (phoneIdentityUsers.length === 1 && !phoneIdentityUsers[0].email) {
      const phoneClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await phoneClient.auth.signInWithPassword({
        phone: "+7" + phoneDigits,
        password,
      });
      if (!error && data?.session) {
        attempts.delete(rateKey);
        return json(sessionPayload(data.session));
      }
    }

    return json({ error: "Номер телефона или пароль указаны неверно." }, 401);
  } catch (error) {
    console.error("LadyGo phone login failed:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Не удалось выполнить вход. Проверьте подключение и повторите попытку." }, 502);
  }
});
