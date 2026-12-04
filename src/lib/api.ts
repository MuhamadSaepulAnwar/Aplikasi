import { getAuthToken } from './firebase';

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAuthToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...init,
    headers,
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errObj = parsed && typeof parsed === 'object' ? (parsed as { error?: string }) : null;
    throw new Error(errObj?.error || `Permintaan gagal (${res.status}).`);
  }

  return parsed as T;
}
