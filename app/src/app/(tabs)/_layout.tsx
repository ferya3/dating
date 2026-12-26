import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router/js-tabs';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { fa } from '@/lib/fa';
import { tick } from '@/lib/haptics';
import { useNoCapture } from '@/lib/lock';
import { useMatches } from '@/lib/session';
import { font, redGradient, useColors } from '@/lib/theme';
import type { Admirer } from '@/lib/types';
import { Glass, Press, tabTargets } from '@/ui/glass';
import { Icon, Txt, type IconName } from '@/ui/kit';

export const unstable_settings = { initialRouteName: 'discover' };

const TABS: Record<string, [title: string, icon: string]> = { discover: ['آشنایی', 'flame'], likes: ['پسندها', 'heart'], chats: ['گفتگوها', 'chatbubble'], me: ['من', 'person'] };

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** A glass capsule floating over the content. The current tab opens up into a lit pill with its name. */
function TabBar({ state, emitter, navigateToTab, badges }: BarProps & { badges: Record<string, number> }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]!.name;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 14, alignItems: 'center', paddingHorizontal: 20 }}>
      <Glass key={current} live target={tabTargets[current]} radius={34} style={{ width: '100%', maxWidth: 400, boxShadow: '0 12px 40px rgba(0,0,0,0.6)' }}>
        <View role="tablist" style={{ flexDirection: 'row', padding: 7, gap: 4 }}>
          {state.routes.filter((r) => TABS[r.name]).map((r) => {
            const [title, icon] = TABS[r.name]!;
            const on = r.name === current, badge = badges[r.name] ?? 0;
            return (
              <Press key={r.key} role="tab" accessibilityRole="tab" accessibilityLabel={badge ? `${title}، ${fa(badge)} تازه` : title} accessibilityState={{ selected: on }} aria-selected={on} outer={{ flex: on ? 1.9 : 1 }}
                onPress={() => { const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!on && !e.defaultPrevented) { tick(); navigateToTab(r.key); } }}
                style={{ height: 52, borderRadius: 26, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {on && <LinearGradient colors={redGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
                <View>
                  <Icon name={(on ? icon : `${icon}-outline`) as IconName} size={23} color={on ? 'onRed' : 'dim'} />
                  {badge > 0 && !on && <View style={{ position: 'absolute', top: -7, end: -10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 17 }}>{fa(badge)}</Txt></View>}
                </View>
                {on && <Txt numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 24 }}>{title}</Txt>}
              </Press>);
          })}
        </View>
      </Glass>
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  useNoCapture();
  const chats = useMatches().data?.reduce((n, m) => n + m.unread, 0) ?? 0;
  const likes = useQuery({ queryKey: ['likes'], queryFn: () => api<Admirer[]>('GET', '/likes') }).data?.length ?? 0;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} badges={{ chats, likes }} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="discover" /><Tabs.Screen name="likes" /><Tabs.Screen name="chats" /><Tabs.Screen name="me" />
    </Tabs>
  );
}
