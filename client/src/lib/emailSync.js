import { fetchWithAuth, AuthError } from './api';
import { supabase } from './supabase';

/**
 * Get a fresh Google access token, refreshing if needed.
 *
 * Strategy:
 *  1. Try refreshing the Supabase session — this can yield a new provider_token
 *     if Supabase still has the upstream Google refresh token on file.
 *  2. If the Supabase session refresh doesn't return a provider_token, fall back
 *     to our server-side refresh endpoint using the stored Google refresh_token.
 *  3. If neither works, fall back to the (possibly stale) localStorage value and
 *     let the server reject it if it's truly expired.
 */
async function getGoogleAccessToken() {
  // --- Attempt 1: Refresh Supabase session to get a new provider_token ---
  try {
    const { data, error } = await supabase.auth.refreshSession();
    if (!error && data?.session?.provider_token) {
      const freshToken = data.session.provider_token;
      localStorage.setItem('ee_provider_token', freshToken);

      // Supabase may also hand back a new refresh token
      if (data.session.provider_refresh_token) {
        localStorage.setItem('ee_provider_refresh_token', data.session.provider_refresh_token);
      }

      return freshToken;
    }
  } catch {
    // Non-fatal — fall through to next strategy
  }

  // --- Attempt 2: Server-side refresh using the Google refresh_token ---
  const refreshToken = localStorage.getItem('ee_provider_refresh_token');
  if (refreshToken) {
    try {
      const res = await fetchWithAuth('/email-sync/refresh-token', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (res.access_token) {
        localStorage.setItem('ee_provider_token', res.access_token);
        return res.access_token;
      }
    } catch (err) {
      if (err instanceof AuthError) throw err; // re-throw auth errors — redirect is already happening
      // Non-fatal for other errors — fall through to cached token
    }
  }

  // --- Attempt 3: Return whatever is in localStorage (may be stale) ---
  const cached = localStorage.getItem('ee_provider_token');
  if (!cached) {
    throw new Error('No Google access token found. Please sign in with Google to sync emails.');
  }
  return cached;
}

export async function startEmailSync(daysBack = 7) {
  const accessToken = await getGoogleAccessToken();

  return fetchWithAuth('/email-sync', {
    method: 'POST',
    body: JSON.stringify({
      access_token: accessToken,
      days_back: daysBack,
    }),
  });
}

export async function getEmailSyncStatus() {
  return fetchWithAuth('/email-sync/status');
}

export async function acknowledgeJob(jobId) {
  return fetchWithAuth(`/email-sync/jobs/${jobId}`, {
    method: 'DELETE',
  });
}
