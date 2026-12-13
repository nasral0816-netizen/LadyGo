import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_GATEWAY_URL = 'https://ladygo-apk-gateway.onrender.com/supabase';
const SUPABASE_GATEWAY_ORIGIN = 'https://ladygo-apk-gateway.onrender.com';
const DIRECT_SUPABASE_ORIGIN = 'https://itlzvcklnxznrtaqjttc.supabase.co';

// Prefer the direct Supabase connection when it is reachable (fast path with VPN).
// Networks that block Supabase automatically fall back to the Render gateway.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || DIRECT_SUPABASE_ORIGIN;
let preferredSupabaseOrigin = new URL(SUPABASE_URL).origin;

const getSupabaseFallbackUrl = requestUrl => {
  try {
    const request = new URL(requestUrl);
    const configured = new URL(SUPABASE_URL);
    if (request.origin === configured.origin && request.origin === DIRECT_SUPABASE_ORIGIN) {
      return SUPABASE_GATEWAY_URL + '/supabase' + request.pathname + request.search + request.hash;
    }
    if (request.origin === SUPABASE_GATEWAY_ORIGIN && request.pathname.startsWith('/supabase/')) {
      return DIRECT_SUPABASE_ORIGIN + request.pathname.slice('/supabase'.length) + request.search + request.hash;
    }
  } catch (_) {}
  return null;
};

export const toSupabaseProxyUrl = value => {
  const url = String(value || '');
  if (preferredSupabaseOrigin === SUPABASE_GATEWAY_ORIGIN) {
    return url.replace(DIRECT_SUPABASE_ORIGIN, SUPABASE_GATEWAY_URL);
  }
  return url;
};

// Wake the gateway in the background so the no-VPN fallback is ready if needed.
void fetch(SUPABASE_GATEWAY_ORIGIN + '/api/health').catch(() => {});

const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';
const SUPABASE_REQUEST_TIMEOUT_MS = 8000;
const SUPABASE_GATEWAY_TIMEOUT_MS = 20000;
const SUPABASE_READ_RETRIES = 1;

const fetchWithTimeout = async (input, init = {}) => {
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const requestUrl = String(input?.url || input || '');
  const isAuthRequest = /\/auth\/v1\//.test(requestUrl);
  const safePasswordLogin = method === 'POST' && /\/auth\/v1\/token\?grant_type=password(?:&|$)/.test(requestUrl);
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method) || safePasswordLogin;
  const externalSignal = init?.signal || input?.signal;
  const maxAttempts = retryable ? SUPABASE_READ_RETRIES + 1 : 1;
  const fallbackUrl = retryable ? getSupabaseFallbackUrl(requestUrl) : null;

  const requestOnce = async (target, timeoutMs) => {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener?.('abort', abortFromCaller, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(target, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.('abort', abortFromCaller);
    }
  };

  const primaryUrl = fallbackUrl && preferredSupabaseOrigin === SUPABASE_GATEWAY_ORIGIN
    ? fallbackUrl
    : input;
  const alternateUrl = primaryUrl === input ? fallbackUrl : input;
  const isGatewayTarget = target => String(target?.url || target || '').startsWith(SUPABASE_GATEWAY_URL);
  const timeoutFor = target => isAuthRequest && isGatewayTarget(target)
    ? SUPABASE_GATEWAY_TIMEOUT_MS
    : SUPABASE_REQUEST_TIMEOUT_MS;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await requestOnce(primaryUrl, timeoutFor(primaryUrl));
      if (retryable && alternateUrl && (response.status === 408 || response.status >= 500)) {
        const fallbackResponse = await requestOnce(alternateUrl, timeoutFor(alternateUrl));
        preferredSupabaseOrigin = isGatewayTarget(alternateUrl) ? SUPABASE_GATEWAY_ORIGIN : DIRECT_SUPABASE_ORIGIN;
        console.warn('LadyGo Supabase request switched to its alternate network route.');
        return fallbackResponse;
      }
      preferredSupabaseOrigin = isGatewayTarget(primaryUrl) ? SUPABASE_GATEWAY_ORIGIN : DIRECT_SUPABASE_ORIGIN;
      return response;
    } catch (primaryError) {
      if (externalSignal?.aborted) throw primaryError;
      if (alternateUrl && alternateUrl !== primaryUrl) {
        try {
          const fallbackResponse = await requestOnce(alternateUrl, timeoutFor(alternateUrl));
          preferredSupabaseOrigin = isGatewayTarget(alternateUrl) ? SUPABASE_GATEWAY_ORIGIN : DIRECT_SUPABASE_ORIGIN;
          console.warn('LadyGo Supabase request used its alternate network route.');
          return fallbackResponse;
        } catch (fallbackError) {
          if (attempt + 1 >= maxAttempts) throw fallbackError;
        }
      } else if (attempt + 1 >= maxAttempts) {
        throw primaryError;
      }
      await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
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
