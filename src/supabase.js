
import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_GATEWAY_URL = 'https://ladygo-apk-gateway.onrender.com/supabase';
const DIRECT_SUPABASE_ORIGIN = 'https://itlzvcklnxznrtaqjttc.supabase.co';
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_GATEWAY_URL;

// Read-only requests can switch between the Render gateway and Supabase directly.
// This handles networks that can reach one route but block the other. Mutations
// are deliberately excluded because replaying an order/payment write is unsafe.
const getSupabaseFallbackUrl = requestUrl => {
  try {
    const request = new URL(requestUrl);
    const configured = new URL(SUPABASE_URL);
    if (request.origin === configured.origin && request.pathname.startsWith('/supabase/')) {
      return DIRECT_SUPABASE_ORIGIN + request.pathname.slice('/supabase'.length) + request.search + request.hash;
    }
    if (request.origin === DIRECT_SUPABASE_ORIGIN) {
      return SUPABASE_GATEWAY_URL + request.pathname + request.search + request.hash;
    }
  } catch (_) {}
  return null;
};
export const toSupabaseProxyUrl = value => String(value || '').replace(DIRECT_SUPABASE_ORIGIN, SUPABASE_URL);

// Warm the existing free gateway before the first interactive Auth request.
void fetch('https://ladygo-apk-gateway.onrender.com/api/health').catch(() => {});
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';

const SUPABASE_REQUEST_TIMEOUT_MS = 18000;
const SUPABASE_READ_RETRIES = 1;

// Bound REST/Auth/Storage/Edge Function requests. Retry only safe read methods;
// mutation POSTs are never replayed, avoiding duplicate orders or uploads.
const fetchWithTimeout = async (input, init = {}) => {
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const requestUrl = String(input?.url || input || '');
  // Password-token exchange is safe to retry once after a transport failure;
  // signup, uploads, orders and every other mutation are never replayed.
  const isAuthRequest = /\/auth\/v1\//.test(requestUrl);
  const safePasswordLogin = method === 'POST' && /\/auth\/v1\/token\?grant_type=password(?:&|$)/.test(requestUrl);
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method) || safePasswordLogin;
  const requestTimeoutMs = isAuthRequest ? 60000 : SUPABASE_REQUEST_TIMEOUT_MS;
  const externalSignal = init?.signal || input?.signal;
  const maxAttempts = retryable ? SUPABASE_READ_RETRIES + 1 : 1;

  const fallbackUrl = retryable ? getSupabaseFallbackUrl(requestUrl) : null;
  const requestOnce = async target => {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener?.('abort', abortFromCaller, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      return await fetch(target, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.('abort', abortFromCaller);
    }
  };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await requestOnce(input);
    } catch (primaryError) {
      if (externalSignal?.aborted) throw primaryError;
      if (fallbackUrl && fallbackUrl !== requestUrl) {
        try {
          const fallbackResponse = await requestOnce(fallbackUrl);
          console.warn('LadyGo Supabase request used its network fallback route.');
          return fallbackResponse;
        } catch (fallbackError) {
          if (attempt + 1 >= maxAttempts) throw fallbackError;
        }
      } else if (attempt + 1 >= maxAttempts) {
        throw primaryError;
      }
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw new Error('Supabase request failed after bounded retries');
};

export const isConfigured =
  typeof SUPABASE_URL === 'string' &&
  SUPABASE_URL.startsWith('https://') &&
  typeof SUPABASE_KEY === 'string' &&
  (SUPABASE_KEY.startsWith('sb_publishable_') || SUPABASE_KEY.startsWith('eyJ'));

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        storage: AsyncStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: 'pkce'
      },
      global: { fetch: fetchWithTimeout }
    })
  : null;
