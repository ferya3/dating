import { useEffect } from 'react';
import { I18nManager, Platform } from 'react-native';
import { useFonts, Vazirmatn_400Regular, Vazirmatn_500Medium, Vazirmatn_700Bold, Vazirmatn_900Black } from '@expo-google-fonts/vazirmatn';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LockGate } from '@/lib/lock';
import { SessionProvider, useCatalog, useLive, useMe, useSession } from '@/lib/session';
import { useColors } from '@/lib/theme';
import { errorText } from '@/lib/api';
import { Screen } from '@/ui/glass';
import { DialogHost, State } from '@/ui/kit';

export const unstable_settings = { initialRouteName: 'index' };
SplashScreen.preventAutoHideAsync().catch(() => {});
// Built apps are RTL from app.json. This covers the development client; it takes effect on the next start.
if (Platform.OS !== 'web') { I18nManager.allowRTL(true); I18nManager.forceRTL(true); }
else if (typeof document !== 'undefined') { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'fa'; document.documentElement.style.background = '#070405'; }

export default function Root() {
  const [fonts, fontError] = useFonts({ Vazirmatn_400Regular, Vazirmatn_500Medium, Vazirmatn_700Bold, Vazirmatn_900Black, ...Ionicons.font });
  if (!fonts && !fontError) return null;
  return <SafeAreaProvider><SessionProvider><LockGate><Screens /></LockGate><DialogHost /></SessionProvider></SafeAreaProvider>;
}

function Screens() {
  const c = useColors();
  const { ready, signedIn, settingUp } = useSession();
  const me = useMe();
  const catalog = useCatalog();
  const member = signedIn && !!me.data?.profile && !settingUp;
  useLive(member);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  const home = !signedIn ? 'welcome' : member ? { name: '(tabs)', params: { screen: 'discover' } } : 'onboarding';
  const loading = !ready || !catalog.data || (signedIn && !me.data);
  if (loading) {
    const error = catalog.error ?? me.error;
    return (
      <Screen>
        {error ? <State icon="cloud-offline-outline" title="به انار وصل نشدیم" note={errorText(error)} action={{ title: 'تلاش دوباره', onPress: () => { catalog.refetch(); if (signedIn) me.refetch(); } }} /> : <State busy />}
      </Screen>);
  }
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!signedIn} redirectTo={home}><Stack.Screen name="welcome" /><Stack.Screen name="login" /></Stack.Protected>
        <Stack.Protected guard={signedIn && !member} redirectTo={home}><Stack.Screen name="onboarding" /></Stack.Protected>
        <Stack.Protected guard={member} redirectTo={home}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat/[id]" /><Stack.Screen name="person/[id]" /><Stack.Screen name="filters" /><Stack.Screen name="edit" />
          <Stack.Screen name="preview" /><Stack.Screen name="privacy" /><Stack.Screen name="hide-from" /><Stack.Screen name="blocked" />
          <Stack.Screen name="devices" /><Stack.Screen name="verify" /><Stack.Screen name="date-plan" /><Stack.Screen name="account" />
        </Stack.Protected>
        <Stack.Screen name="safety" /><Stack.Screen name="legal" />
      </Stack>
    </>
  );
}
