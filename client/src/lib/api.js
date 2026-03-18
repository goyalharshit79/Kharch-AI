import { supabase } from './supabase';

export const API_BASE_URL = `http://${window.location.hostname}:8000/api`;

export async function fetchWithAuth(endpoint, options = {}) {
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

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = 'An error occurred';
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorData.message || errorMessage;
    } catch {
      // Ignored if response is not JSON
    }

    if (response.status === 401) {
      localStorage.removeItem('ee_token');
      localStorage.removeItem('ee_user');
    }

    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}
