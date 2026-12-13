import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_GATEWAY_URL = 'https://ladygo-apk-gateway.onrender.com/supabase';
export const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_GATEWAY_URL).replace(/\/+$/, '');
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';
const SUPABASE_REQUEST_TIMEOUT_MS = 60000;
const SUPABASE_READ_RETRIES = 1;

const fetchWithTimeout = async (input, init = {}) => {
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const requestUrl = String(input?.url || input || '');
  const safePasswordLogin = method === 'POST' && /\/auth\/v1\/token\?grant_type=password(?:&|$)/.test(requestUrl);
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method) || safePasswordLogin;
  const externalSignal = init?.signal || input?.signal;
  const maxAttempts = retryable ? SUPABASE_READ_RETRIES + 1 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) controller.abort();
    else externalSignal?.addEventListener?.('abort', abortFromCaller, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), SUPABASE_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(input, { ...init, signal: controller.signal });
      if (retryable && (response.status === 408 || response.status >= 500) && attempt + 1 < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 250 * (2 ** attempt)));
        continue;
      }
      return response;
    } catch (error) {
      if (externalSignal?.aborted || attempt + 1 >= maxAttempts) throw error;
      await new Promise(resolve => setTimeout(resolve, 250 * (2 ** attempt)));
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener?.('abort', abortFromCaller);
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
