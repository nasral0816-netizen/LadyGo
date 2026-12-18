import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://ladygo.pages.dev/supabase'
).replace(/\/+$/, '');
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';
const SUPABASE_REQUEST_TIMEOUT_MS = 15000;
const SUPABASE_STORAGE_TIMEOUT_MS = 60000;
const SUPABASE_READ_RETRIES = 1;

const fetchWithTimeout = async (input, init = {}) => {
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const requestUrl = String(input?.url || input || '');
  const safePasswordLogin = method === 'POST' && /\/auth\/v1\/token\?grant_type=password(?:&|$)/.test(requestUrl);
  // Never replay order creation, payments, profile mutations, or other writes.
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method) || safePasswordLogin;
  const externalSignal = init?.signal || input?.signal;

  for (let attempt = 0; attempt <= (retryable ? SUPABASE_READ_RETRIES : 0); attempt += 1) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener?.('abort', abortFromCaller, { once: true });
    const timeoutMs = /\/storage\/v1\/object(?:\/|$)/.test(requestUrl) ? SUPABASE_STORAGE_TIMEOUT_MS : SUPABASE_REQUEST_TIMEOUT_MS;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const requestInput = input instanceof Request ? input.clone() : input;
      const response = await fetch(requestInput, { ...init, signal: controller.signal });
      if (retryable && (response.status === 408 || response.status >= 500) && attempt < SUPABASE_READ_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, 300));
        continue;
      }
      return response;
    } catch (error) {
      if (externalSignal?.aborted || !retryable || attempt >= SUPABASE_READ_RETRIES) throw error;
      await new Promise(resolve => setTimeout(resolve, 300));
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.('abort', abortFromCaller);
    }
  }
  throw new Error('LadyGo Cloudflare API gateway request failed after bounded retry');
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
