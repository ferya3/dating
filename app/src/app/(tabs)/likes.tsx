import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorText } from '@/lib/api';
import { celebrate } from '@/lib/haptics';
import { useLabels } from '@/lib/session';
import { useColors } from '@/lib/theme';
import type { Admirer } from '@/lib/types';
import { Glass, Press } from '@/ui/glass';
import { Button, Frame, Sheet, State, tell, Txt } from '@/ui/kit';
import { MatchSheet, PersonMenu } from '@/ui/people';
import { NameLine, Photo, ProfileView, Shade } from '@/ui/profile';

export default function Likes() {
  const c = useColors();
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
      if (r.match) { celebrate(); setMatch({ id: r.match.id, person: p }); qc.invalidateQueries({ queryKey: ['matches'] }); }
    } catch (e) { setOpen(null); await tell('ثبت نشد', errorText(e)); q.refetch(); } finally { setBusy(false); }
  };
  const about = (p: Admirer) => p.target === 'photo' ? 'عکست را پسندید' : p.target === 'bio' ? 'معرفی‌ات را پسندید' : p.target ? `پسندید: «${label('prompts', p.target.slice(7))}»` : 'تو را پسندید';
  return (
    <>
      <Frame tab="likes" back={false} title="پسندها">{(pad) => q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="پسندها بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} /> : (
        <FlatList data={q.data} numColumns={2} keyExtractor={(p) => p.id} refreshing={q.isRefetching} onRefresh={() => q.refetch()} progressViewOffset={pad.paddingTop} showsVerticalScrollIndicator={false}
          columnWrapperStyle={{ gap: 12 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, flexGrow: 1, ...pad }}
          ListEmptyComponent={<State icon="heart-outline" title="هنوز پسندی نرسیده" note="هر کس تو را بپسندد این‌جا می‌بینی‌اش، رایگان و بدون قفل. جواب دادن به یکی دو پرسش در پروفایلت شانست را بیشتر می‌کند." />}
          renderItem={({ item: p }) => (
            <Press accessibilityLabel={`دیدن پروفایل ${p.name}`} onPress={() => setOpen(p)} outer={{ flex: 1, maxWidth: '48.5%' }}>
              <Photo path={p.photos[0]} ratio={0.68} radius={28} label={`عکس ${p.name}`} />
              <View style={{ position: 'absolute', inset: 0, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: c.line, justifyContent: 'flex-end', padding: 13, gap: 3 }}>
                <Shade />
                {p.note && <Glass tone="photo" radius={16} style={{ paddingHorizontal: 11, paddingVertical: 7, marginBottom: 5 }}><Txt kind="small" numberOfLines={3}>{p.note}</Txt></Glass>}
                <NameLine person={p} kind="heading" /><Txt kind="small" color="dim" numberOfLines={1}>{about(p)}</Txt>
              </View>
            </Press>)} />)}
      </Frame>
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
    </>
  );
}
