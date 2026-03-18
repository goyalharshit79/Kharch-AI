import { fetchWithAuth } from './api';

export async function startEmailSync(daysBack = 7) {
  const accessToken = localStorage.getItem('ee_provider_token');
  if (!accessToken) {
    throw new Error('No Google access token found. Please sign in with Google to sync emails.');
  }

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
