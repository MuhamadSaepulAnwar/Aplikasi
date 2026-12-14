import { getAuthToken } from './firebase';

let inMemorySessionToken: string | null = null;

export function setSessionToken(token: string | null) {
  inMemorySessionToken = token;
}

export function getSessionToken(): string | null {
  return inMemorySessionToken;
}

export async function publicPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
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

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = inMemorySessionToken || (await getAuthToken());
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
