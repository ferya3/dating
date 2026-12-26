import { useRef, useState } from 'react';
import { Animated, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, errorText } from '@/lib/api';
import { useMe } from '@/lib/session';
import { celebrate, tick } from '@/lib/haptics';
import type { Suggestion } from '@/lib/types';
import { Appear, Screen } from '@/ui/glass';
import { Fade, IconButton, Logo, Notice, State, TAB_SPACE, tell, Txt } from '@/ui/kit';
import { MatchSheet, LikeSheet, PersonMenu } from '@/ui/people';
import { ProfileView } from '@/ui/profile';

type Deck = { people: Suggestion[]; likesLeft: number; reason?: string };

export default function Discover() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const deck = useQuery({ queryKey: ['discover'], queryFn: () => api<Deck>('GET', '/discover'), staleTime: Infinity });
  const scroll = useRef<ScrollViewInstance>(null);
  const [liking, setLiking] = useState<{ target: string; about: string } | null>(null);
  const [match, setMatch] = useState<{ id: string; person: Suggestion } | null>(null);
  const [busy, setBusy] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const person = deck.data?.people[0];

  const next = (likesLeft?: number) => {
    const rest = deck.data!.people.slice(1);
    qc.setQueryData<Deck>(['discover'], (d) => d && { ...d, people: d.people.slice(1), likesLeft: likesLeft ?? d.likesLeft });
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (!rest.length) deck.refetch();
  };
  const swipe = async (kind: 'like' | 'pass', note?: string, target?: string) => {
    if (!person || busy) return;
    tick();
    setBusy(true);
    try {
      const r = await api<{ match: { id: string } | null; likesLeft: number }>('POST', '/swipes', { userId: person.id, kind, note: note?.trim() || undefined, target });
      setLiking(null); setCanUndo(kind === 'pass'); next(r.likesLeft);
      if (r.match) { celebrate(); setMatch({ id: r.match.id, person }); qc.invalidateQueries({ queryKey: ['matches'] }); qc.invalidateQueries({ queryKey: ['likes'] }); }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) { setLiking(null); next(); } // left or hid meanwhile
      else { setLiking(null); await tell('ثبت نشد', errorText(e)); }
    } finally { setBusy(false); }
  };
  const undo = async () => {
    setBusy(true);
    try {
      const r = await api<{ person: Suggestion | null }>('POST', '/swipes/undo');
      if (r.person) qc.setQueryData<Deck>(['discover'], (d) => d && { ...d, people: [r.person!, ...d.people.filter((p) => p.id !== r.person!.id)] });
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch (e) { await tell('برگردانده نشد', errorText(e)); } finally { setCanUndo(false); setBusy(false); }
  };

  const approved = me?.photos.some((p) => p.status === 'approved');
  const notice = me?.status === 'limited' ? <Notice tone="warn">چند نفر درباره‌ی حسابت گزارش داده‌اند. تا پایان بررسی، به دیگران نشان داده نمی‌شوی.</Notice>
    : me && !approved ? <Notice action={{ title: me.photos.length ? 'دیدن وضعیت عکس‌ها' : 'افزودن عکس', onPress: () => router.push('/edit') }}>{me.photos.length ? 'عکست در انتظار بررسی است. بعد از تأیید به دیگران نشان داده می‌شوی.' : 'هنوز عکسی نداری، پس دیگران تو را نمی‌بینند.'}</Notice> : null;

  const [scrolled] = useState(() => new Animated.Value(0));
  const column = { width: '100%', maxWidth: 560, alignSelf: 'center' } as const;
  const dock = insets.bottom + TAB_SPACE;
  const message = deck.isPending || (!person && deck.isFetching) ? <State busy />
    : deck.isError ? <State icon="cloud-offline-outline" title="پیشنهادها بارگذاری نشد" note={errorText(deck.error)} action={{ title: 'تلاش دوباره', onPress: () => deck.refetch() }} />
      : deck.data.reason === 'hidden' ? <State icon="eye-off-outline" title="پروفایلت پنهان است" note="تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی. گفتگوهایت باز می‌مانند." action={{ title: 'تنظیمات حریم خصوصی', onPress: () => router.push('/privacy') }} />
        : !person ? <State icon="flame-outline" title="فعلاً کس دیگری نیست" note="فیلترها را کمی بازتر کن، یا فردا دوباره سر بزن." action={{ title: 'تغییر فیلترها', onPress: () => router.push('/filters') }} /> : null;

  return (
    <>
      <Screen tab="discover" overlay={<>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 84, opacity: scrolled }}><Fade /></Animated.View>
        {person && !message && <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: dock + 104 }}><Fade up /></View>}
        <View pointerEvents="box-none" style={[column, { position: 'absolute', top: insets.top + 10, paddingHorizontal: 16, gap: 12 }]}>
          <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Logo size={34} /><Txt kind="title" style={{ flex: 1, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 10 }}>انار</Txt>
            {person && <PersonMenu glass person={person} onGone={() => next()} />}
            <IconButton tone="glass" size={46} name="options-outline" label="فیلترها" onPress={() => router.push('/filters')} />
          </View>
          {!person && notice}
        </View>
        {person && !message && (
          <View pointerEvents="box-none" style={[column, { position: 'absolute', bottom: dock, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 }]}>
            <IconButton tone="glass" size={64} name="close" label={`رد شدن از ${person.name}`} disabled={busy} onPress={() => swipe('pass')} />
            <IconButton tone="glass" size={48} name="arrow-undo" label="برگرداندن نفر قبلی" disabled={busy || !canUndo} onPress={undo} />
            <IconButton tone="red" size={72} name="heart" label={`پسندیدن ${person.name}`} disabled={busy} onPress={() => setLiking({ target: '', about: person.name })} />
          </View>)}
      </>}>
        {message ?? (person && (
          <ScrollView ref={scroll} scrollEventThrottle={16} onScroll={(e) => scrolled.setValue(Math.min(1, Math.max(0, (e.nativeEvent.contentOffset.y - 120) / 200)))} showsVerticalScrollIndicator={false} contentContainerStyle={[column, { paddingBottom: dock + 96 }]}>
            <Appear key={person.id}>
              <ProfileView immersive below={dock + 84} person={person} shared={person.shared} reasons={[person.sameIntent && 'هدف یکسان', person.sameCity && 'هم‌شهری'].filter((x): x is string => !!x)}
                onLike={(target, about) => setLiking({ target, about })} />
            </Appear>
            {notice && <View style={{ padding: 16 }}>{notice}</View>}
          </ScrollView>))}
      </Screen>
      {person && <LikeSheet open={!!liking} name={person.name} about={liking?.about ?? ''} busy={busy} left={deck.data?.likesLeft ?? 0} onClose={() => setLiking(null)} onSend={(note) => swipe('like', note, liking?.target || undefined)} />}
      <MatchSheet match={match} onClose={() => setMatch(null)} />
    </>
  );
}
