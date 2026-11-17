import { supabase } from './supabase';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8000/api`;

/**
 * Custom error class for auth failures.
 * When this is thrown, the user is already being redirected to /login —
 * components should NOT show a toast for this error type.
 */
export class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthError';
    this.isAuthError = true;
  }
}

/**
 * Thrown when the user's plan doesn't have access to a feature.
 * Components can catch this and show an upgrade prompt.
 */
export class PlanError extends Error {
  constructor(message, requiredPlan, detail) {
    super(message);
    this.name = 'PlanError';
    this.isPlanError = true;
    this.requiredPlan = requiredPlan; // 'pro' or 'any'
    this.detail = detail;
  }
}

// Global flag to prevent multiple 401 handlers from cascading
let _isHandling401 = false;

/**
 * Maps HTTP status codes and network errors to user-friendly messages.
 */
function friendlyMessage(status, serverMessage) {
  if (status === 403) return 'You don\'t have permission to perform this action.';
  if (status === 404) return 'The requested resource was not found.';
  if (status === 409) return 'This action conflicts with existing data. Please refresh and try again.';
  if (status === 422) return serverMessage || 'The data you submitted is invalid. Please check and try again.';
  if (status === 429) return serverMessage || 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our end. Please try again in a moment.';
  return serverMessage || 'Something went wrong. Please try again.';
}

// Retry config for transient errors (429, 5xx, network failures)
const MAX_RETRIES = 3;
const BASE_DELAY = 1000; // ms
const MAX_DELAY = 15000; // ms

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function fetchWithAuth(endpoint, options = {}) {
  // If we're already handling a 401 redirect, don't make more requests
  if (_isHandling401) {
    throw new AuthError('Session expired. Redirecting...');
  }

  const attempt = options._attempt || 0;
  let response;

  try {
    // Always get the fresh token from Supabase (handles auto-refresh)
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    if (!token) {
      console.warn('[API] No token available for', endpoint);
      throw new AuthError('Not authenticated.');
    }

    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
      'Authorization': `Bearer ${token}`,
    };

    // eslint-disable-next-line no-unused-vars
    const { raw, _attempt, _retried, ...fetchOptions } = options;
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });
  } catch (err) {
    if (err instanceof AuthError) throw err;
    // Network failure — retry with backoff
    if (attempt < MAX_RETRIES) {
      const delay = Math.min(BASE_DELAY * 2 ** attempt + Math.random() * 1000, MAX_DELAY);
      console.warn(`[API] Network error on ${endpoint}, retrying in ${Math.round(delay)}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delay);
      return fetchWithAuth(endpoint, { ...options, _attempt: attempt + 1 });
    }
    throw new Error('Unable to connect to the server. Please check your internet connection and try again.');
  }

  if (!response.ok) {
    // Retry on 429 (rate limit) or 5xx (server error) with backoff
    // A daily AI cap (429 DAILY_LIMIT) won't clear by retrying.
    const isDailyLimit = response.status === 429
      && (await response.clone().json().catch(() => null))?.detail?.code === 'DAILY_LIMIT';
    if ((response.status === 429 || response.status >= 500) && !isDailyLimit && attempt < MAX_RETRIES) {
      // Respect Retry-After header if present
      const retryAfter = response.headers.get('Retry-After');
      const delay = retryAfter
        ? Math.min(parseInt(retryAfter, 10) * 1000 || BASE_DELAY, MAX_DELAY)
        : Math.min(BASE_DELAY * 2 ** attempt + Math.random() * 1000, MAX_DELAY);
      console.warn(`[API] ${response.status} on ${endpoint}, retrying in ${Math.round(delay)}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delay);
      return fetchWithAuth(endpoint, { ...options, _attempt: attempt + 1 });
    }

    let serverMessage = '';
    let errorData = null;
    try {
      errorData = await response.json();
      serverMessage = typeof errorData.detail === 'string'
        ? errorData.detail
        : errorData.detail?.message || errorData.message || '';
    } catch {
      // Response is not JSON — that's fine
    }

    // 403 with plan error codes — throw PlanError instead
    if (response.status === 403 && errorData?.detail?.code) {
      const code = errorData.detail.code;
      if (code === 'PRO_REQUIRED') {
        throw new PlanError('Pro plan required', 'pro', errorData.detail);
      }
      if (code === 'PLAN_REQUIRED') {
        throw new PlanError('Active subscription required', 'any', errorData.detail);
      }
    }

    // 401 Unauthorized — try refreshing the session once before giving up
    if (response.status === 401 && !options._retried) {
      console.warn('[API] 401 on', endpoint, '— refreshing session and retrying');
      try {
        const { data, error } = await supabase.auth.refreshSession();
        if (!error && data?.session) {
          // Retry with the fresh token
          return fetchWithAuth(endpoint, { ...options, _retried: true, _attempt: 0 });
        }
      } catch {
        // Refresh failed — fall through to sign out
      }

      // Refresh didn't help — sign out (only once across all requests)
      if (!_isHandling401) {
        _isHandling401 = true;
        console.error('[API] Auth failed after refresh attempt on', endpoint);
        localStorage.removeItem('ee_token');
        localStorage.removeItem('ee_user');
        localStorage.removeItem('ee_provider_token');
        localStorage.removeItem('ee_provider_refresh_token');
        supabase.auth.signOut().catch(() => {});
        window.location.href = '/landing';
      }
      throw new AuthError('Your session has expired. Redirecting to login...');
    }

    throw new Error(friendlyMessage(response.status, serverMessage));
  }

  if (response.status === 204) {
    return null;
  }

  // Streaming callers (e.g. assistant SSE) need the Response itself.
  if (options.raw) {
    return response;
  }

  return response.json();
}
