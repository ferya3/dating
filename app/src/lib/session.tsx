import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { QueryClient, QueryClientProvider, focusManager, useQuery, useQueryClient } from '@tanstack/react-query';
import { accessToken, api, ApiError, BASE, clearSession, hasSession, loadSession, refreshSession, saveSession, setSignedOutHandler } from './api';
import type { Catalog, Match, Me } from './types';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } },
});

/** settingUp: the profile exists but the person is still adding photos in onboarding. */
type Ctx = { ready: boolean; signedIn: boolean; settingUp: boolean; setSettingUp: (v: boolean) => void; signIn: (t: { accessToken: string; refreshToken: string }) => Promise<void>; signOut: () => Promise<void> };
const SessionContext = createContext<Ctx>(null!);
export const useSession = () => useContext(SessionContext);

function SessionState({ children }: PropsWithChildren) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  useEffect(() => {
    // Nothing of one account may remain in memory for the next.
    setSignedOutHandler(() => { setSignedIn(false); setSettingUp(false); qc.clear(); });
    loadSession().then(() => { setSignedIn(hasSession()); setReady(true); });
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, [qc]);
  const value = useMemo<Ctx>(() => ({
    ready, signedIn, settingUp, setSettingUp,
    signIn: async (t) => { await saveSession(t); setSignedIn(true); },
    signOut: async () => { try { await api('POST', '/auth/logout'); } catch { /* local sign-out must always work */ } await clearSession(); },
  }), [ready, signedIn, settingUp]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
export const SessionProvider = ({ children }: PropsWithChildren) => (
  <QueryClientProvider client={queryClient}><SessionState>{children}</SessionState></QueryClientProvider>);

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<Me>('GET', '/me'), enabled: useSession().signedIn });
export const useMatches = () => useQuery({ queryKey: ['matches'], queryFn: () => api<Match[]>('GET', '/matches'), enabled: useSession().signedIn });
export const useCatalog = () => useQuery({ queryKey: ['catalog'], queryFn: () => api<Catalog>('GET', '/catalog'), staleTime: Infinity });

/** id -> label lookups for profile fields. */
export function useLabels() {
  const { data } = useCatalog();
  return useMemo(() => (group: keyof Catalog, id: string | null | undefined) => data?.[group].find((o) => o.id === id)?.label ?? '', [data]);
}

type Live = { type: string; matchId?: string };
const listeners = new Set<(e: Live) => void>();
export const onLive = (fn: (e: Live) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
let socket: WebSocket | null = null;
export const sendTyping = (matchId: string) => { if (socket?.readyState === 1) socket.send(JSON.stringify({ type: 'typing', matchId })); };

/** Keeps one WebSocket open while the app is in the foreground. Events only say what to refetch. */
export function useLive(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    let stopped = false, tries = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const connect = () => {
      if (stopped || socket || AppState.currentState === 'background') return;
      const ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/realtime');
      socket = ws;
      ws.onopen = () => ws.send(JSON.stringify({ token: accessToken() }));
      ws.onmessage = (m) => {
        const e = JSON.parse(String(m.data)) as Live;
        if (e.type === 'ready') {
          if (tries) { qc.invalidateQueries({ queryKey: ['matches'] }); qc.invalidateQueries({ queryKey: ['messages'] }); }
          tries = 0;
        }
        if (e.type === 'like' || e.type === 'match') qc.invalidateQueries({ queryKey: ['likes'] });
        if (['message', 'match', 'unmatch'].includes(e.type)) qc.invalidateQueries({ queryKey: ['matches'] });
        if (e.type === 'message' || e.type === 'read') qc.invalidateQueries({ queryKey: ['messages', e.matchId] });
        listeners.forEach((fn) => fn(e));
      };
      ws.onclose = async (c) => {
        if (socket === ws) socket = null;
        if (stopped) return;
        tries++;
        if (c.code === 4401) { try { if (!await refreshSession()) return; } catch { /* offline: retry below */ } }
        timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** Math.min(tries, 5)) * (0.7 + Math.random() * 0.6));
      };
    };
    connect();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') { clearTimeout(timer); tries = Math.max(tries, 1); connect(); }
      else if (s === 'background') socket?.close();
    });
    return () => { stopped = true; clearTimeout(timer); sub.remove(); socket?.close(); socket = null; };
  }, [enabled, qc]);
}
