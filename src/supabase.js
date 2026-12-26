import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

// Use the independently deployed Worker first. Keep Pages and the Supabase
// project hostname as bounded fallbacks for networks that filter one hostname.
const DEFAULT_SUPABASE_URL = 'https://ladygo-api.nasral08-16.workers.dev/supabase';
export const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL
).replace(/\/+$/, '');
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';
const SUPABASE_BACKUP_BASE_URLS = [
  'https://ladygo-api.nasral08-16.workers.dev/supabase',
  'https://ladygo.pages.dev/supabase',
  'https://itlzvcklnxznrtaqjttc.supabase.co'
];
const SUPABASE_API_BASE_URLS = [...new Set([SUPABASE_URL, ...SUPABASE_BACKUP_BASE_URLS])];
const SUPABASE_REQUEST_TIMEOUT_MS = 25000;
const SUPABASE_STORAGE_TIMEOUT_MS = 45000;
const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 500, 502, 503, 504, 520, 522, 523, 524]);
// These POST RPCs are read-only operations. Mutating RPCs and all other writes
// are deliberately excluded to prevent accidental duplicate orders/actions.
const SAFE_READ_RPC_NAMES = new Set([
  'ladygo_list_admins',
  'ladygo_admin_list_live_drivers',
  'ladygo_admin_list_support_tickets',
  'ladygo_get_assigned_passenger_contact',
  'ladygo_get_driver_earnings',
  'ladygo_get_driver_orders',
  'ladygo_get_passenger_trip_driver_contacts'
]);
const SAFE_READ_FUNCTION_ACTIONS = new Map([
  ['pricing-service', new Set(['quote', 'route'])]
]);

function getSupabaseRequestTargets(requestUrl, retryable) {
  if (!retryable) return [requestUrl];
  const configuredBase = SUPABASE_URL.replace(/\/+$/, '');
  if (!requestUrl.startsWith(configuredBase)) return [requestUrl];
  const suffix = requestUrl.slice(configuredBase.length);
  if (!/^\/(?:auth|rest|storage|functions|realtime)\/v1(?:\/|$)/.test(suffix)) {
    return [requestUrl];
  }
  return SUPABASE_API_BASE_URLS.map(base => base + suffix);
}

const fetchWithTimeout = async (input, init = {}) => {
  const isRequest = typeof Request !== 'undefined' && input instanceof Request;
  const method = String(init?.method || (isRequest ? input.method : input?.method) || 'GET').toUpperCase();
  const requestUrl = String(isRequest ? input.url : input?.url || input || '');
  const safePasswordLogin = method === 'POST'
    && /\/auth\/v1\/token\?grant_type=password(?:&|$)/i.test(requestUrl);
  // Phone login is a read-only authentication exchange. Retry it through the
  // remaining official gateways when one route times out or returns 5xx.
  const safePhonePasswordLogin = method === 'POST'
    && /\/functions\/v1\/phone-password-login(?:\?|$)/i.test(requestUrl);
  // Auth signup is idempotent for a normalized email: Auth will return the
  // existing-account response rather than create a second user. Allow only
  // this Auth endpoint to fail over; all business mutations stay single-route.
  const safeSignUp = method === 'POST'
    && /\/auth\/v1\/signup(?:\?|$)/i.test(requestUrl);
  const rpcMatch = method === 'POST'
    ? requestUrl.match(/\/rest\/v1\/rpc\/([a-z0-9_]+)(?:\?|$)/i)
    : null;
  const safeReadRpc = Boolean(rpcMatch && SAFE_READ_RPC_NAMES.has(rpcMatch[1].toLowerCase()));
  const functionMatch = method === 'POST'
    ? requestUrl.match(/\/functions\/v1\/([a-z0-9_-]+)(?:\?|$)/i)
    : null;
  let functionAction = null;
  if (typeof init?.body === 'string') {
    try { functionAction = JSON.parse(init.body)?.action || null; } catch (_) {}
  } else if (init?.body && typeof init.body === 'object' && !Array.isArray(init.body)) {
    functionAction = init.body.action || null;
  }
  const allowedFunctionActions = functionMatch
    ? SAFE_READ_FUNCTION_ACTIONS.get(functionMatch[1].toLowerCase())
    : null;
  const safeReadFunction = Boolean(allowedFunctionActions && allowedFunctionActions.has(functionAction));
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method) || safePasswordLogin || safePhonePasswordLogin || safeSignUp || safeReadRpc || safeReadFunction;
  const targets = getSupabaseRequestTargets(requestUrl, retryable);
  const externalSignal = init?.signal || (isRequest ? input.signal : null);
  const timeoutMs = /\/storage\/v1\/object(?:\/|$)/.test(requestUrl)
    ? SUPABASE_STORAGE_TIMEOUT_MS
    : SUPABASE_REQUEST_TIMEOUT_MS;
  let lastError = null;

  for (let attempt = 0; attempt < targets.length; attempt += 1) {
    const targetUrl = targets[attempt];
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener?.('abort', abortFromCaller, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const requestInput = isRequest ? new Request(targetUrl, input.clone()) : targetUrl;
      const response = await fetch(requestInput, { ...init, signal: controller.signal });
      if (retryable && RETRYABLE_HTTP_STATUSES.has(response.status) && attempt < targets.length - 1) {
        try { await response.body?.cancel?.(); } catch (_) {}
        await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (externalSignal?.aborted || !retryable || attempt >= targets.length - 1) throw error;
      try {
        const host = new URL(targetUrl).host;
        console.warn('LadyGo API endpoint failed; trying the next route:', host, error?.message || error);
      } catch (_) {}
      await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.('abort', abortFromCaller);
    }
  }

  throw lastError || new Error('All LadyGo API routes are unavailable');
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

 // Keep Supabase token refresh tied to the foreground lifecycle on Android/iOS.
 // This avoids background refresh timers competing with app startup and resume work.
 if (supabase) {
   const syncAuthRefreshWithAppState = (state) => {
     if (state === 'active') {
       void supabase.auth.startAutoRefresh();
     } else {
       void supabase.auth.stopAutoRefresh();
     }
   };
   syncAuthRefreshWithAppState(AppState.currentState || 'active');
   AppState.addEventListener('change', syncAuthRefreshWithAppState);
 }
