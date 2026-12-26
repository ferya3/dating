import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, errorText } from '@/lib/api';
import { useLabels } from '@/lib/session';
import { useColors } from '@/lib/theme';
import type { Admirer } from '@/lib/types';
import { Button, Header, Sheet, State, tell, Txt } from '@/ui/kit';
import { MatchSheet, PersonMenu } from '@/ui/people';
import { NameLine, Photo, ProfileView } from '@/ui/profile';

export default function Likes() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const label = useLabels();
  const q = useQuery({ queryKey: ['likes'], queryFn: () => api<Admirer[]>('GET', '/likes') });
  const [open, setOpen] = useState<Admirer | null>(null);
  const [match, setMatch] = useState<{ id: string; person: Admirer } | null>(null);
  const [busy, setBusy] = useState(false);
  const answer = async (p: Admirer, kind: 'like' | 'pass') => {
    setBusy(true);
    try {
      const r = await api<{ match: { id: string } | null }>('POST', '/swipes', { userId: p.id, kind });
      setOpen(null);
      qc.setQueryData<Admirer[]>(['likes'], (l) => l?.filter((x) => x.id !== p.id));
      qc.setQueryData<{ people: { id: string }[] }>(['discover'], (d) => d && { ...d, people: d.people.filter((x) => x.id !== p.id) });
      if (r.match) { setMatch({ id: r.match.id, person: p }); qc.invalidateQueries({ queryKey: ['matches'] }); }
    } catch (e) { setOpen(null); await tell('ثبت نشد', errorText(e)); q.refetch(); } finally { setBusy(false); }
  };
  const about = (p: Admirer) => p.target === 'photo' ? 'عکست را پسندید' : p.target === 'bio' ? 'معرفی‌ات را پسندید' : p.target ? `پسندید: «${label('prompts', p.target.slice(7))}»` : 'تو را پسندید';
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Header back={false} title="پسندها" />
        {q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="پسندها بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} /> : (
          <FlatList data={q.data} keyExtractor={(p) => p.id} refreshing={q.isRefetching} onRefresh={() => q.refetch()} contentContainerStyle={{ padding: 16, gap: 14, flexGrow: 1 }}
            ListEmptyComponent={<State icon="heart-outline" title="هنوز پسندی نرسیده" note="هر کس تو را بپسندد این‌جا می‌بینی‌اش، رایگان و بدون قفل. جواب دادن به یکی دو پرسش در پروفایلت شانست را بیشتر می‌کند." />}
            renderItem={({ item: p }) => (
              <View style={{ backgroundColor: c.card, borderRadius: 22, borderWidth: 1, borderColor: c.line, padding: 12, gap: 12 }}>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={{ width: 110 }}><Photo path={p.photos[0]} radius={14} label={`عکس ${p.name}`} /></View>
                  <View style={{ flex: 1, gap: 4 }}><NameLine person={p} kind="heading" /><Txt kind="small" color="dim">{label('cities', p.city)} · {about(p)}</Txt>
                    {p.note && <View style={{ backgroundColor: c.redSoft, borderRadius: 14, padding: 10 }}><Txt kind="small">{p.note}</Txt></View>}</View>
                </View>
                <Button tone="soft" title="دیدن پروفایل" onPress={() => setOpen(p)} />
              </View>)} />)}
      </View>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        {open && <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} title="من هم پسندیدم" icon="heart" busy={busy} onPress={() => answer(open, 'like')} /><Button tone="soft" title="نه، ممنون" disabled={busy} onPress={() => answer(open, 'pass')} />
          </View>
          <ProfileView person={open} />
          <View style={{ alignSelf: 'center' }}><PersonMenu person={open} onGone={() => setOpen(null)} /></View>
        </>}
      </Sheet>
      <MatchSheet match={match} onClose={() => setMatch(null)} />
    </View>
  );
}
