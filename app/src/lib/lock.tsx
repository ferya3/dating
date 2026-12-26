import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Platform, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { store } from './store';
import { Button, Logo, Txt } from '../ui/kit';
import { Ambient } from '../ui/glass';
import { useColors } from './theme';

const GRACE_MS = 30_000;
export const lockEnabled = async () => (await store.get('lock')) === 'on';

/** Asks for the lock once before turning it on, so nobody locks themselves out. */
export async function setLock(on: boolean): Promise<boolean> {
  if (on && (Platform.OS === 'web' || (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE)) return false;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'تأیید قفل انار', cancelLabel: 'لغو' });
  if (!r.success) return false;
  await store.set('lock', on ? 'on' : 'off');
  return true;
}

/** Keeps other people's photos and messages out of screenshots and the app switcher. */
export function useNoCapture() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    ScreenCapture.preventScreenCaptureAsync('private').catch(() => {});
    if (Platform.OS === 'ios') ScreenCapture.enableAppSwitcherProtectionAsync().catch(() => {});
    return () => { ScreenCapture.allowScreenCaptureAsync('private').catch(() => {}); };
  }, []);
}

export function LockGate({ children }: PropsWithChildren) {
  const c = useColors();
  const [state, setState] = useState<'checking' | 'locked' | 'open'>(Platform.OS === 'web' ? 'open' : 'checking');
  const left = useRef<number | null>(null);
  const asking = useRef(false);
  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'باز کردن انار', cancelLabel: 'لغو' });
      if (r.success) setState('open');
    } finally { asking.current = false; }
  }, []);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    lockEnabled().then((on) => { setState(on ? 'locked' : 'open'); if (on) unlock(); });
    const sub = AppState.addEventListener('change', async (s) => {
      if (s === 'background') left.current ??= Date.now();
      else if (s === 'active' && left.current !== null) {
        const away = Date.now() - left.current;
        left.current = null;
        if (away > GRACE_MS && !asking.current && await lockEnabled()) { setState('locked'); unlock(); }
      }
    });
    return () => sub.remove();
  }, [unlock]);
  return (
    <View style={{ flex: 1 }}>
      {state !== 'checking' && children}
      {state !== 'open' && (
        // Covers rather than unmounts, so a half-written message survives.
        <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 32 }}>
          <Ambient strong /><Logo size={112} />
          {state === 'locked' && <><Txt kind="title">انار قفل است</Txt><Button title="باز کردن" onPress={unlock} /></>}
        </View>
      )}
    </View>
  );
}
