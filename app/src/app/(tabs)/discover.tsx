import { useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, errorText } from '@/lib/api';
import { useMe } from '@/lib/session';
import { useColors } from '@/lib/theme';
import type { Suggestion } from '@/lib/types';
import { Header, IconButton, Notice, State, tell } from '@/ui/kit';
import { MatchSheet, LikeSheet, PersonMenu } from '@/ui/people';
import { ProfileView } from '@/ui/profile';

type Deck = { people: Suggestion[]; likesLeft: number; reason?: string };

export default function Discover() {
  const c = useColors();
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
    setBusy(true);
    try {
      const r = await api<{ match: { id: string } | null; likesLeft: number }>('POST', '/swipes', { userId: person.id, kind, note: note?.trim() || undefined, target });
      setLiking(null); setCanUndo(kind === 'pass'); next(r.likesLeft);
      if (r.match) { setMatch({ id: r.match.id, person }); qc.invalidateQueries({ queryKey: ['matches'] }); qc.invalidateQueries({ queryKey: ['likes'] }); }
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

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Header back={false} title="آشنایی" right={<View style={{ flexDirection: 'row' }}>
          {person && <PersonMenu person={person} onGone={() => next()} />}
          <IconButton name="options-outline" label="فیلترها" onPress={() => router.push('/filters')} />
        </View>} />
        {deck.isPending || (!person && deck.isFetching) ? <State busy />
          : deck.isError ? <State icon="cloud-offline-outline" title="پیشنهادها بارگذاری نشد" note={errorText(deck.error)} action={{ title: 'تلاش دوباره', onPress: () => deck.refetch() }} />
            : deck.data.reason === 'hidden' ? <State icon="eye-off-outline" title="پروفایلت پنهان است" note="تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی. گفتگوهایت باز می‌مانند." action={{ title: 'تنظیمات حریم خصوصی', onPress: () => router.push('/privacy') }} />
              : !person ? <View style={{ flex: 1 }}><View style={{ paddingHorizontal: 20 }}>{notice}</View><State icon="compass-outline" title="فعلاً کس دیگری نیست" note="فیلترها را کمی بازتر کن، یا فردا دوباره سر بزن." action={{ title: 'تغییر فیلترها', onPress: () => router.push('/filters') }} /></View>
                : <>
                  <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110, gap: 14 }}>
                    {notice}
                    <ProfileView person={person} shared={person.shared} reasons={[person.sameIntent && 'هدف یکسان', person.sameCity && 'هم‌شهری'].filter((x): x is string => !!x)}
                      onLike={(target, about) => setLiking({ target, about })} />
                  </ScrollView>
                  <View style={{ position: 'absolute', bottom: 16, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 18, backgroundColor: c.bg, borderRadius: 44, borderWidth: 1, borderColor: c.line, paddingVertical: 8, paddingHorizontal: 16 }}>
                    <IconButton tone="card" size={60} name="close" label={`رد شدن از ${person.name}`} disabled={busy} onPress={() => swipe('pass')} />
                    <IconButton size={48} name="arrow-undo" label="برگرداندن نفر قبلی" disabled={busy || !canUndo} onPress={undo} />
                    <IconButton tone="red" size={60} name="heart" label={`پسندیدن ${person.name}`} disabled={busy} onPress={() => setLiking({ target: '', about: person.name })} />
                  </View>
                </>}
      </View>
      {person && <LikeSheet open={!!liking} name={person.name} about={liking?.about ?? ''} busy={busy} left={deck.data?.likesLeft ?? 0} onClose={() => setLiking(null)} onSend={(note) => swipe('like', note, liking?.target || undefined)} />}
      <MatchSheet match={match} onClose={() => setMatch(null)} />
    </View>
  );
}
