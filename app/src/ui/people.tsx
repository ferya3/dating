import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorText } from '@/lib/api';
import { fa } from '@/lib/fa';
import { useCatalog } from '@/lib/session';
import type { Person } from '@/lib/types';
import { ask, Button, Choices, Field, Group, IconButton, Notice, Row, Sheet, tell, Txt } from './kit';
import { Appear } from './glass';
import { Avatar } from './profile';

export function LikeSheet({ open, name, about, busy, left, onClose, onSend }: { open: boolean; name: string; about: string; busy: boolean; left: number; onClose: () => void; onSend: (note: string) => void }) {
  const [note, setNote] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title={`پسندیدن ${about}`}>
      <Field label="یادداشت کوتاه (اختیاری)" value={note} onChangeText={setNote} count={200} multiline placeholder="مثلاً: از کوه جمعه‌ات بیشتر بگو." hint={`${name} این یادداشت را کنار پسندت می‌بیند.`} />
      <Button title={note.trim() ? 'فرستادن با یادداشت' : 'فرستادن پسند'} icon="heart" busy={busy} onPress={() => { onSend(note); setNote(''); }} />
      <Txt kind="small" color="dim" center>امروز {fa(left)} پسند دیگر داری.</Txt>
    </Sheet>);
}

export function MatchSheet({ match, onClose }: { match: { id: string; person: Person } | null; onClose: () => void }) {
  return (
    <Sheet open={!!match} onClose={onClose} title="هم را پسندیدید!">
      {match && <>
        <View style={{ alignItems: 'center', gap: 10 }}><Appear><Avatar ring person={match.person} size={168} /></Appear><Txt center color="dim">حالا می‌توانی با {match.person.name} حرف بزنی.</Txt></View>
        <Button title="شروع گفتگو" onPress={() => { onClose(); router.push(`/chat/${match.id}`); }} /><Button tone="plain" title="بعداً" onPress={onClose} />
      </>}
    </Sheet>);
}

/** Block and report, reachable from every place a person appears. */
export function PersonMenu({ person, onGone, matchId, glass }: { person: Person; onGone: () => void; matchId?: string; glass?: boolean }) {
  const qc = useQueryClient();
  const { data: catalog } = useCatalog();
  const [mode, setMode] = useState<'menu' | 'report' | null>(null);
  const [category, setCategory] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    try {
      await fn();
      setMode(null); setCategory(''); setDetails('');
      qc.invalidateQueries({ queryKey: ['matches'] }); qc.invalidateQueries({ queryKey: ['likes'] });
      onGone(); after?.();
    } catch (e) { setMode(null); await tell('انجام نشد', errorText(e)); } finally { setBusy(false); }
  };
  const confirm = async (title: string, body: string, yes: string, fn: () => Promise<unknown>) => {
    setMode(null); // two modals cannot be open together on iOS
    if (await ask({ title, body, yes, danger: true })) await act(fn);
  };
  return (
    <>
      <IconButton tone={glass ? 'glass' : 'card'} size={46} name="ellipsis-horizontal" label={`گزینه‌های ${person.name}`} onPress={() => setMode('menu')} />
      <Sheet open={mode === 'menu'} onClose={() => setMode(null)} title={person.name}>
        <Group>
          {matchId && <Row icon="unlink-outline" title="پایان دادن به آشنایی" note="گفتگو برای هردوتان بسته می‌شود." onPress={() => confirm('پایان آشنایی؟', 'گفتگو برای هردو بسته می‌شود و برنمی‌گردد.', 'پایان بده', () => api('DELETE', `/matches/${matchId}`))} />}
          <Row icon="ban-outline" danger title="مسدود کردن" note="دیگر همدیگر را نمی‌بینید. به او خبر نمی‌دهیم." onPress={() => confirm(`${person.name} مسدود شود؟`, 'دیگر همدیگر را نمی‌بینید و گفتگو بسته می‌شود. به او خبر نمی‌دهیم.', 'مسدود کن', () => api('POST', '/blocks', { userId: person.id }))} />
          <Row icon="flag-outline" danger title="گزارش و مسدود کردن" onPress={() => setMode('report')} />
        </Group>
      </Sheet>
      <Sheet open={mode === 'report'} onClose={() => setMode(null)} title={`گزارش ${person.name}`}>
        {catalog && <Choices options={catalog.reportCategories} value={[category]} onChange={setCategory} />}
        {(category === 'threat' || category === 'offline') && <Notice tone="warn" action={{ title: 'راه‌های کمک فوری', onPress: () => { setMode(null); router.push('/safety'); } }}>اگر همین حالا در خطری، اول با ۱۱۰ تماس بگیر. اگر کسی اخاذی می‌کند، پول نده و پیام‌ها را پاک نکن.</Notice>}
        <Field label="چه اتفاقی افتاد؟ (اختیاری)" value={details} onChangeText={setDetails} multiline count={1000} />
        <Notice>به او نمی‌گوییم چه کسی گزارش داده. اگر گفتگو داشته‌اید، ۵۰ پیام آخر همراه گزارش برای بررسی فرستاده می‌شود.</Notice>
        <Button tone="danger" title="فرستادن گزارش" busy={busy} disabled={!category} onPress={() => act(() => api('POST', '/reports', { userId: person.id, category, details }), () => { tell('گزارشت رسید', `${person.name} مسدود شد و تیم بررسی، گزارشت را می‌خواند.`); })} />
      </Sheet>
    </>
  );
}
