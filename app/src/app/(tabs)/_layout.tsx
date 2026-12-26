import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { fa } from '@/lib/fa';
import { useNoCapture } from '@/lib/lock';
import { useMatches } from '@/lib/session';
import { font, useColors } from '@/lib/theme';
import type { Admirer } from '@/lib/types';
import { Icon, type IconName } from '@/ui/kit';

export const unstable_settings = { initialRouteName: 'discover' };

export default function TabsLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  useNoCapture();
  const unread = useMatches().data?.reduce((n, m) => n + m.unread, 0) ?? 0;
  const likes = useQuery({ queryKey: ['likes'], queryFn: () => api<Admirer[]>('GET', '/likes') }).data?.length ?? 0;
  const tab = (title: string, icon: string, badge?: number) => ({
    title, tabBarBadge: badge ? fa(badge) : undefined,
    tabBarIcon: ({ focused }: { focused: boolean }) => <Icon name={(focused ? icon : `${icon}-outline`) as IconName} size={24} color={focused ? 'red' : 'dim'} />,
  });
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: c.red, tabBarInactiveTintColor: c.dim, tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12, lineHeight: 20 },
      tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line, height: 66 + insets.bottom, paddingTop: 5, paddingBottom: 7 + insets.bottom }, tabBarBadgeStyle: { fontFamily: font.bold, backgroundColor: c.red, color: c.onRed }, sceneStyle: { backgroundColor: c.bg },
    }}>
      <Tabs.Screen name="discover" options={tab('آشنایی', 'compass')} />
      <Tabs.Screen name="likes" options={tab('پسندها', 'heart', likes)} />
      <Tabs.Screen name="chats" options={tab('گفتگوها', 'chatbubbles', unread)} />
      <Tabs.Screen name="me" options={tab('من', 'person')} />
    </Tabs>
  );
}
