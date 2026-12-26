import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { fa } from '@/lib/fa';
import { useSaveProfile } from '@/lib/save';
import { useCatalog, useLabels, useMe } from '@/lib/session';
import type { Profile } from '@/lib/types';
import { Glass } from '@/ui/glass';
import { Button, Choices, Group, IconButton, Page, Toggle, Txt } from '@/ui/kit';

export default function Filters() {
  const p = useMe().data!.profile!;
  const cat = useCatalog().data!;
  const label = useLabels();
  const { save, busy } = useSaveProfile();
  const [f, setF] = useState({ pref_age_min: p.pref_age_min, pref_age_max: p.pref_age_max, pref_scope: p.pref_scope, pref_intents: p.pref_intents, pref_verified: p.pref_verified });
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const step = (title: string, value: number, min: number, max: number, on: (v: number) => void) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Txt kind="small" color="dim">{title}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <IconButton tone="card" size={44} name="remove" label={`کم کردن ${title}`} disabled={value <= min} onPress={() => on(value - 1)} />
        <Txt kind="title" accessibilityLiveRegion="polite" style={{ minWidth: 40, textAlign: 'center' }}>{fa(value)}</Txt>
        <IconButton tone="card" size={44} name="add" label={`زیاد کردن ${title}`} disabled={value >= max} onPress={() => on(value + 1)} />
      </View>
    </View>);
  return (
    <Page title="فیلترها" footer={<Button title="نشان بده" busy={busy} onPress={async () => { if (await save(f)) router.back(); }} />}>
      <View style={{ gap: 12 }}><Txt kind="heading">سن</Txt><Glass radius={28} style={{ flexDirection: 'row', paddingVertical: 18 }}>
        {step('از', f.pref_age_min, 18, f.pref_age_max, (v) => set({ pref_age_min: v }))}{step('تا', f.pref_age_max, f.pref_age_min, 99, (v) => set({ pref_age_max: v }))}</Glass></View>
      <View style={{ gap: 8 }}><Txt kind="heading">کجا؟</Txt>
        <Choices options={[{ id: 'city', label: `فقط ${label('cities', p.city)}` }, { id: 'near', label: 'تا حدود ۲۰۰ کیلومتر' }, { id: 'country', label: 'همه‌جا' }]} value={[f.pref_scope]} onChange={(v) => set({ pref_scope: v as Profile['pref_scope'] })} /></View>
      <View style={{ gap: 8 }}><Txt kind="heading">هدف</Txt>
        <Choices options={cat.intents} value={f.pref_intents} onChange={(id) => set({ pref_intents: f.pref_intents.includes(id) ? f.pref_intents.filter((x) => x !== id) : [...f.pref_intents, id] })} />
        <Txt kind="small" color="dim">اگر چیزی انتخاب نکنی، همه‌ی هدف‌ها نشان داده می‌شوند.</Txt></View>
      <Group><Toggle title="فقط هویت‌های تأییدشده" value={f.pref_verified} onChange={(pref_verified) => set({ pref_verified })} /></Group>
      <Txt kind="small" color="dim">این فیلترها دوطرفه‌اند: کسی که سنت خارج از انتخابش باشد هم به تو نشان داده نمی‌شود.</Txt>
    </Page>
  );
}
