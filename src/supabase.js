import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_GATEWAY_URL = 'https://ladygo-apk-gateway.onrender.com/supabase';
const SUPABASE_DIRECT_URL = 'https://itlzvcklnxznrtaqjttc.supabase.co';
export const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_GATEWAY_URL).replace(/\/+$/, '');
const SUPABASE_FALLBACK_URL = new URL(SUPABASE_URL).origin === SUPABASE_DIRECT_URL
  ? SUPABASE_GATEWAY_URL
  : SUPABASE_DIRECT_URL;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';
const SUPABASE_REQUEST_TIMEOUT_MS = 60000;
const SUPABASE_READ_RETRIES = 1;
const isGatewayInfrastructureFailure = async response => {
  if (![404, 502, 503, 504].includes(response?.status)) return false;
  const contentType = response.headers?.get?.('content-type') || '';
  if (response.status === 404 && /text\\/html/i.test(contentType)) return true;
  if (response.status >= 500) {
    try {
      const body = await response.clone().text();
      return /LADYGO_PROXY_UNAVAILABLE|temporarily unavailable|service unavailable|suspended/i.test(body);
    } catch { return true; }
  }
  return false;
};

const makeFallbackInput = input => {
  const rawUrl = String(input?.url || input || '');
  const source = new URL(rawUrl);
  const configured = new URL(SUPABASE_URL);
  if (source.origin !== configured.origin) return input;

  const configuredPath = configured.pathname.replace(/\/+$/, '');
  let requestPath = source.pathname;
  if (configuredPath && configuredPath !== '/' && requestPath.startsWith(configuredPath + '/')) {
    requestPath = requestPath.slice(configuredPath.length);
  }

  const target = new URL(SUPABASE_FALLBACK_URL);
  target.pathname = target.pathname.replace(/\/+$/, '') + requestPath;
  target.search = source.search;
  target.hash = source.hash;
  return typeof input === 'string' ? target.toString() : new Request(target.toString(), input);
};

const fetchWithTimeout = async (input, init = {}) => {
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const requestUrl = String(input?.url || input || '');
  const safePasswordLogin = method === 'POST' && /\/auth\/v1\/token\?grant_type=password(?:&|$)/.test(requestUrl);
  // Never replay order creation, payments, profile mutations, or other writes.
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method) || safePasswordLogin;
  const externalSignal = init?.signal || input?.signal;
  const maxAttempts = retryable ? SUPABASE_READ_RETRIES + 1 : 2;
  const gatewayIsPrimary = new URL(SUPABASE_URL).origin === new URL(SUPABASE_GATEWAY_URL).origin;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener?.('abort', abortFromCaller, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), SUPABASE_REQUEST_TIMEOUT_MS);

    try {
      const attemptInput = attempt === 0 ? input : makeFallbackInput(input);
      const response = await fetch(attemptInput, { ...init, signal: controller.signal });
      const fallbackForGateway = attempt === 0 && gatewayIsPrimary && await isGatewayInfrastructureFailure(response);
      if ((retryable && (response.status === 408 || response.status >= 500) || fallbackForGateway) && attempt + 1 < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 250));
        continue;
      }
      return response;
    } catch (error) {
      if (externalSignal?.aborted || attempt + 1 >= maxAttempts || (!retryable && !gatewayIsPrimary)) throw error;
      await new Promise(resolve => setTimeout(resolve, 250));
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.('abort', abortFromCaller);
    }
  }

  throw new Error('Supabase request failed after bounded primary and fallback attempts');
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
