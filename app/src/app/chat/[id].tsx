import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { uuid } from 'expo';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, errorText } from '@/lib/api';
import { clock, day } from '@/lib/fa';
import { useNoCapture } from '@/lib/lock';
import { onLive, sendTyping, useMatches } from '@/lib/session';
import { font, useColors } from '@/lib/theme';
import type { Message } from '@/lib/types';
import { Glass, Press, Screen } from '@/ui/glass';
import { ask, IconButton, Notice, State, tell, Txt } from '@/ui/kit';
import { PersonMenu } from '@/ui/people';
import { Avatar, NameLine } from '@/ui/profile';

type Outgoing = { clientId: string; body: string; confirmed: boolean; failed: boolean };
const WARN: Record<string, string> = {
  money: 'حرف پول یا اطلاعات بانکی است. به کسی که حضوری نمی‌شناسی پول نفرست؛ رایج‌ترین کلاهبرداری همین است.',
  link: 'این پیام لینک دارد. تا به فرستنده اعتماد نداری بازش نکن و جایی رمز یا کد وارد نکن.',
  contact: 'پیشنهاد رفتن به پیام‌رسان دیگر است. تا گفتگو این‌جاست، می‌توانیم در صورت مزاحمت کمک کنیم.',
  abuse: 'این پیام ممکن است آزاردهنده باشد. می‌توانی از منوی بالا گزارشش کنی.',
};

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  useNoCapture();
  const matches = useMatches();
  const match = matches.data?.find((m) => m.id === id);
  const [text, setText] = useState('');
  const [out, setOut] = useState<Outgoing[]>([]);
  const [typing, setTyping] = useState(false);
  const [dock, setDock] = useState(80);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const q = useInfiniteQuery({
    queryKey: ['messages', id], enabled: !!match, initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => api<Message[]>('GET', `/matches/${id}/messages${pageParam ? `?before=${pageParam}` : ''}`),
    getNextPageParam: (last) => (last.length === 50 ? last[49]!.id : undefined),
  });
  const messages = useMemo(() => {
    const seen = new Set<number>();
    return (q.data?.pages.flat() ?? []).filter((m) => !seen.has(m.id) && seen.add(m.id));
  }, [q.data]);
  const newestTheirs = messages.find((m) => !m.mine)?.id;

  useEffect(() => {
    if (!newestTheirs) return;
    api('POST', `/matches/${id}/read`).then(() => qc.invalidateQueries({ queryKey: ['matches'] })).catch(() => {});
  }, [id, newestTheirs, qc]);
  useEffect(() => {
    const off = onLive((e) => {
      if (e.matchId !== id) return;
      clearTimeout(typingTimer.current);
      setTyping(e.type === 'typing');
      if (e.type === 'typing') typingTimer.current = setTimeout(() => setTyping(false), 4000);
    });
    return () => { off(); clearTimeout(typingTimer.current); };
  }, [id]);

  const deliver = async (o: Outgoing) => {
    setOut((l) => [...l.filter((x) => x.clientId !== o.clientId), { ...o, failed: false }]);
    const drop = () => setOut((l) => l.filter((x) => x.clientId !== o.clientId));
    try {
      const m = await api<Message>('POST', `/matches/${id}/messages`, { clientId: o.clientId, body: o.body, confirmed: o.confirmed });
      drop();
      qc.setQueryData<typeof q.data>(['messages', id], (d) => d && !d.pages.flat().some((x) => x.id === m.id) ? { ...d, pages: [[m, ...d.pages[0]!], ...d.pages.slice(1)] } : d);
      qc.invalidateQueries({ queryKey: ['matches'] });
    } catch (e) {
      if (e instanceof ApiError && e.code.startsWith('confirm_')) {
        drop();
        if (await ask({ title: 'یک لحظه صبر کن', body: e.message, yes: 'با این حال بفرست', no: 'ویرایش پیام', danger: true })) await deliver({ ...o, confirmed: true });
        else setText((t) => t || o.body);
      } else if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) {
        drop(); setText((t) => t || o.body);
        if (e.status === 404) qc.invalidateQueries({ queryKey: ['matches'] }); else await tell('فرستاده نشد', errorText(e));
      } else setOut((l) => l.map((x) => (x.clientId === o.clientId ? { ...x, failed: true } : x)));
    }
  };
  const send = () => { const body = text.trim(); if (!body) return; setText(''); deliver({ clientId: uuid.v4(), body, confirmed: false, failed: false }); };

  if (matches.isPending) return <Screen><State busy /></Screen>;
  if (!match) return <Screen><State icon="chatbubble-outline" title="این گفتگو بسته شده است" note="یکی از شما به آشنایی پایان داده یا حسابش را بسته است." action={{ title: 'گفتگوهای دیگر', onPress: () => router.replace('/chats') }} /></Screen>;

  const bubble = (mine: boolean, body: string, meta: string) => {
    const inner = <View style={{ paddingHorizontal: 17, paddingTop: 10, paddingBottom: 8 }}>
      <Txt selectable>{body}</Txt><Txt kind="small" style={{ fontSize: 12, lineHeight: 19, color: mine ? '#FFE1E5' : c.dim }}>{meta}</Txt></View>;
    return (
      <View style={{ alignSelf: mine ? 'flex-start' : 'flex-end', maxWidth: '82%' }}>
        {mine ? <LinearGradient colors={['#D9142F', '#A80A22']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>{inner}</LinearGradient> : <Glass radius={24}>{inner}</Glass>}
      </View>);
  };
  const column = { width: '100%', maxWidth: 560, alignSelf: 'center' } as const;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen overlay={<>
        <View pointerEvents="box-none" style={[column, { position: 'absolute', top: insets.top + 8, paddingHorizontal: 12 }]}>
          <Glass live radius={34} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 }}>
            <IconButton size={46} name="arrow-forward" label="بازگشت" onPress={() => (router.canGoBack() ? router.back() : router.replace('/chats'))} />
            <Press accessibilityLabel={`دیدن پروفایل ${match.person.name}`} onPress={() => router.push(`/person/${id}`)} outer={{ flex: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <Avatar person={match.person} size={46} /><View style={{ flex: 1 }}><NameLine person={match.person} kind="heading" />{typing && <Txt kind="small" color="red" accessibilityLiveRegion="polite" style={{ lineHeight: 18 }}>در حال نوشتن…</Txt>}</View>
            </Press>
            <PersonMenu person={match.person} matchId={id} onGone={() => router.replace('/chats')} />
          </Glass>
        </View>
        <View pointerEvents="box-none" onLayout={(e) => setDock(e.nativeEvent.layout.height)} style={[column, { position: 'absolute', bottom: 0, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12 + insets.bottom }]}>
          <Glass live radius={32} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, padding: 7 }}>
            <TextInput accessibilityLabel="پیام" placeholder="پیام…" placeholderTextColor={c.dim} selectionColor={c.red} keyboardAppearance="dark" value={text} multiline rows={Platform.OS === 'web' ? 1 : undefined} maxLength={2000} onChangeText={(v) => { setText(v); if (v) sendTyping(id); }}
              style={[{ flex: 1, minHeight: 48, maxHeight: 130, color: c.ink, paddingHorizontal: 16, paddingVertical: 11, fontFamily: font.regular, fontSize: 16, textAlign: 'right', writingDirection: 'rtl' }, { position: 'relative', outlineStyle: 'none' } as object]} />
            <IconButton tone="red" name="arrow-up" label="فرستادن" disabled={!text.trim()} onPress={send} />
          </Glass>
        </View>
      </>}>
        <View style={[{ flex: 1 }, column]}>
          {q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="پیام‌ها بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} /> : (
            // Inverted, so the padding at its "top" is the space above the message box.
            <FlatList inverted data={messages} keyExtractor={(m) => String(m.id)} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 9, paddingTop: dock + 6, paddingBottom: insets.top + 88 }}
              onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
              ListHeaderComponent={<View style={{ gap: 8 }}>{out.map((o) => (
                <Pressable key={o.clientId} disabled={!o.failed} accessibilityRole={o.failed ? 'button' : undefined} accessibilityLabel={o.failed ? `فرستاده نشد، تلاش دوباره: ${o.body}` : undefined} onPress={() => deliver(o)} style={{ opacity: 0.75 }}>
                  {bubble(true, o.body, o.failed ? 'فرستاده نشد. برای تلاش دوباره بزن.' : 'در حال فرستادن…')}
                </Pressable>))}</View>}
              ListFooterComponent={!q.hasNextPage ? <View style={{ gap: 10, paddingBottom: 12 }}>
                <Notice action={{ title: 'نکته‌های ایمنی', onPress: () => router.push('/safety') }}>پول، کد پیامک و عکس خصوصی نفرست. قرار اول را در جای عمومی بگذار.</Notice>
                {!messages.length && !out.length && <Txt center color="dim">از یکی از جواب‌های پروفایل {match.person.name} شروع کن.</Txt>}
              </View> : undefined}
              renderItem={({ item: m, index }) => {
                const older = messages[index + 1];
                return (
                  <View style={{ gap: 9 }}>
                    {(!older || day(older.createdAt) !== day(m.createdAt)) && <Txt kind="small" color="dim" center>{day(m.createdAt)}</Txt>}
                    {bubble(m.mine, m.body, `${clock(m.createdAt)}${m.mine && m.read ? ' · دیده شد' : ''}`)}
                    {m.flags.filter((f) => WARN[f]).slice(0, 1).map((f) => <Notice key={f} tone="warn">{WARN[f]}</Notice>)}
                  </View>);
              }} />)}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
