import { FlatList, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { errorText } from '@/lib/api';
import { fa, shortTime } from '@/lib/fa';
import { useMatches } from '@/lib/session';
import { font, useColors } from '@/lib/theme';
import type { Match } from '@/lib/types';
import { Glass, Press } from '@/ui/glass';
import { Frame, State, Txt } from '@/ui/kit';
import { Avatar, NameLine } from '@/ui/profile';

const open = (m: Match) => ({ accessibilityLabel: `گفتگو با ${m.person.name}${m.unread ? `، ${fa(m.unread)} پیام نخوانده` : ''}`, onPress: () => router.push(`/chat/${m.id}`) });

export default function Chats() {
  const c = useColors();
  const q = useMatches();
  const fresh = q.data?.filter((m) => !m.last) ?? [];
  return (
    <Frame tab="chats" back={false} title="گفتگوها">{(pad) => q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="گفتگوها بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} /> : (
      <FlatList data={q.data.filter((m) => m.last)} keyExtractor={(m) => m.id} refreshing={q.isRefetching} onRefresh={() => q.refetch()} progressViewOffset={pad.paddingTop} showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, gap: 10, paddingHorizontal: 16, ...pad }}
        ListHeaderComponent={fresh.length ? (
          <View style={{ gap: 12, paddingBottom: 12 }}>
            <Txt kind="heading">تازه آشنا شدید</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
              {fresh.map((m) => <Press key={m.id} {...open(m)} style={{ alignItems: 'center', gap: 6 }}><Avatar ring person={m.person} size={82} /><Txt kind="small" numberOfLines={1}>{m.person.name}</Txt></Press>)}
            </ScrollView>
          </View>) : undefined}
        ListEmptyComponent={fresh.length ? <Txt color="dim" center style={{ paddingTop: 40 }}>یکی را انتخاب کن و سلام کن.</Txt>
          : <State icon="chatbubbles-outline" title="هنوز گفتگویی نداری" note="وقتی دو نفر هم را بپسندند، گفتگو این‌جا باز می‌شود." action={{ title: 'دیدن آدم‌ها', onPress: () => router.navigate('/discover') }} />}
        renderItem={({ item: m }) => (
          <Press {...open(m)}>
            <Glass radius={28} tone={m.unread ? 'red' : 'plain'} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 12 }}>
              <Avatar person={m.person} size={62} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><View style={{ flexShrink: 1 }}><NameLine person={m.person} kind="heading" /></View><Txt kind="small" color="dim">{shortTime(m.last!.at)}</Txt></View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Txt kind="small" numberOfLines={1} color={m.unread ? 'ink' : 'dim'} style={{ flex: 1, fontFamily: m.unread ? font.bold : font.regular }}>{m.last!.mine ? 'تو: ' : ''}{m.last!.body.replace(/\n/g, ' ')}</Txt>
                  {m.unread > 0 && <View style={{ minWidth: 24, height: 24, borderRadius: 12, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}><Txt kind="small" style={{ lineHeight: 20, fontFamily: font.bold }}>{fa(m.unread)}</Txt></View>}
                </View>
              </View>
            </Glass>
          </Press>)} />)}
    </Frame>
  );
}
