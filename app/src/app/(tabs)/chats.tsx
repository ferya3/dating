import { FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorText } from '@/lib/api';
import { fa, shortTime } from '@/lib/fa';
import { useMatches } from '@/lib/session';
import { font, useColors } from '@/lib/theme';
import { Header, State, Txt } from '@/ui/kit';
import { Avatar, NameLine } from '@/ui/profile';

export default function Chats() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const q = useMatches();
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Header back={false} title="گفتگوها" />
        {q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="گفتگوها بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} /> : (
          <FlatList data={q.data} keyExtractor={(m) => m.id} refreshing={q.isRefetching} onRefresh={() => q.refetch()} contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={<State icon="chatbubbles-outline" title="هنوز گفتگویی نداری" note="وقتی دو نفر هم را بپسندند، گفتگو این‌جا باز می‌شود." action={{ title: 'دیدن آدم‌ها', onPress: () => router.navigate('/discover') }} />}
            renderItem={({ item: m }) => (
              <Pressable accessibilityRole="button" accessibilityLabel={`گفتگو با ${m.person.name}${m.unread ? `، ${m.unread} پیام نخوانده` : ''}`} onPress={() => router.push(`/chat/${m.id}`)}
                style={({ pressed }) => ({ flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: pressed ? c.sunk : 'transparent' })}>
                <Avatar person={m.person} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><View style={{ flexShrink: 1 }}><NameLine person={m.person} kind="heading" /></View><Txt kind="small" color="dim">{shortTime(m.last?.at ?? m.createdAt)}</Txt></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Txt kind="small" numberOfLines={1} color={m.unread ? 'ink' : 'dim'} style={{ flex: 1, fontFamily: m.unread ? font.bold : font.regular }}>{m.last ? `${m.last.mine ? 'تو: ' : ''}${m.last.body.replace(/\n/g, ' ')}` : 'تازه آشنا شدید؛ سلام کن!'}</Txt>
                    {m.unread > 0 && <View style={{ minWidth: 24, height: 24, borderRadius: 12, backgroundColor: c.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}><Txt kind="small" color="onRed" style={{ lineHeight: 20, fontFamily: font.bold }}>{fa(m.unread)}</Txt></View>}
                  </View>
                </View>
              </Pressable>)} />)}
      </View>
    </View>
  );
}
