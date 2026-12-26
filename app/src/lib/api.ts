import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import { store } from './store';

export const BASE = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
// A release build must never talk to a real server in clear text.
if (!__DEV__ && !BASE.startsWith('https://') && !/^http:\/\/localhost(:|$)/.test(BASE)) {
  throw new Error('EXPO_PUBLIC_API_URL must use https in release builds');
}
export const photoUrl = (path: string) => BASE + path;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

type Tokens = { accessToken: string; refreshToken: string };
let tokens: Tokens | null = null;
let onSignedOut = () => {};
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn; };
export const hasSession = () => !!tokens;
export const accessToken = () => tokens?.accessToken ?? null;

export async function loadSession() {
  const raw = await store.get('session');
  try { tokens = raw ? JSON.parse(raw) : null; } catch { tokens = null; }
}
export async function saveSession(t: Tokens) { tokens = t; await store.set('session', JSON.stringify(t)); }
export async function clearSession() { tokens = null; await store.remove('session'); onSignedOut(); }

async function send(method: string, path: string, body: unknown, raw: boolean): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), raw ? 90_000 : 20_000);
  try {
    return await fetch(BASE + path, {
      method, signal: abort.signal,
      headers: {
        ...(tokens && { Authorization: `Bearer ${tokens.accessToken}` }),
        ...(body !== undefined && { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' }),
      },
      body: body === undefined ? undefined : raw ? (body as BodyInit) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'offline', 'اتصال برقرار نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.');
  } finally { clearTimeout(timer); }
}

// Single flight: refresh tokens rotate, so two refreshes at once would look like token theft to the server.
let refreshing: Promise<boolean> | null = null;
export const refreshSession = () => (refreshing ??= doRefresh().finally(() => { refreshing = null; }));
async function doRefresh(): Promise<boolean> {
  if (!tokens) return false;
  const used = tokens.refreshToken;
  const r = await send('POST', '/auth/refresh', { refreshToken: used }, false);
  if (tokens?.refreshToken !== used) return !!tokens; // signed out or in again meanwhile
  if (r.ok) { await saveSession(await r.json()); return true; }
  if (r.status === 401) await clearSession(); // only a clear refusal signs out, not a server hiccup
  return false;
}

export async function api<T = unknown>(method: string, path: string, body?: unknown, opts: { raw?: boolean } = {}): Promise<T> {
  const used = tokens?.accessToken;
  let r = await send(method, path, body, !!opts.raw);
  if (r.status === 401 && used) {
    const ok = tokens?.accessToken !== used ? !!tokens : await refreshSession();
    if (ok) r = await send(method, path, body, !!opts.raw);
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(r.status, data?.code ?? 'server', data?.message ?? 'مشکلی پیش آمد. دوباره امتحان کنید.');
  return data as T;
}

export async function uploadImage<T>(path: string, uri: string): Promise<T> {
  const body = Platform.OS === 'web' ? await (await fetch(uri)).blob() : await new File(uri).bytes();
  return api<T>('POST', path, body, { raw: true });
}
export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'مشکلی پیش آمد. دوباره امتحان کنید.');
