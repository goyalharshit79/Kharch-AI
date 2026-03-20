import { supabase } from './supabase';

export const API_BASE_URL = `http://${window.location.hostname}:8000/api`;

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
 * Maps HTTP status codes and network errors to user-friendly messages.
 */
function friendlyMessage(status, serverMessage) {
  if (status === 403) return 'You don\'t have permission to perform this action.';
  if (status === 404) return 'The requested resource was not found.';
  if (status === 409) return 'This action conflicts with existing data. Please refresh and try again.';
  if (status === 422) return serverMessage || 'The data you submitted is invalid. Please check and try again.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our end. Please try again in a moment.';
  // For other errors, use server message if reasonable, otherwise generic
  return serverMessage || 'Something went wrong. Please try again.';
}

export async function fetchWithAuth(endpoint, options = {}) {
  let response;

  try {
    // Always get the fresh token from Supabase (handles auto-refresh)
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (networkError) {
    // Network failure (offline, DNS, CORS, server down, etc.)
    throw new Error('Unable to connect to the server. Please check your internet connection and try again.');
  }

  if (!response.ok) {
    let serverMessage = '';
    try {
      const errorData = await response.json();
      serverMessage = errorData.detail || errorData.message || '';
    } catch {
      // Response is not JSON — that's fine
    }

    // 401 Unauthorized → sign out and redirect to login
    if (response.status === 401) {
      localStorage.removeItem('ee_token');
      localStorage.removeItem('ee_user');
      localStorage.removeItem('ee_provider_token');
      localStorage.removeItem('ee_provider_refresh_token');
      // Sign out via Supabase (non-blocking)
      supabase.auth.signOut().catch(() => {});
      // Redirect to login
      window.location.href = '/landing';
      throw new AuthError('Your session has expired. Redirecting to login...');
    }

    throw new Error(friendlyMessage(response.status, serverMessage));
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
