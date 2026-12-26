import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { fa, latin } from '@/lib/fa';
import { useSaveProfile } from '@/lib/save';
import { useCatalog, useMe } from '@/lib/session';
import type { Option } from '@/lib/types';
import { Button, Choices, Field, Page, Picker, tell, Txt } from '@/ui/kit';
import { PhotoGrid } from '@/ui/photos';

export default function Edit() {
  const cat = useCatalog().data!;
  const p = useMe().data!.profile!;
  const { save, busy } = useSaveProfile();
  const [f, setF] = useState(() => ({
    name: p.name, city: p.city, intent: p.intent, seeking: p.seeking, bio: p.bio, job: p.job, height: p.height ? String(p.height) : '', education: p.education, smoking: p.smoking,
    marital: p.marital, children: p.children, interests: p.interests, prompts: [0, 1, 2].map((i): { id: string | null; answer: string } => ({ id: p.prompts[i]?.id ?? null, answer: p.prompts[i]?.answer ?? '' })),
  }));
  const set = (x: Partial<typeof f>) => setF((o) => ({ ...o, ...x }));
  const prompt = (i: number, x: Partial<(typeof f.prompts)[number]>) => set({ prompts: f.prompts.map((o, j) => (j === i ? { ...o, ...x } : o)) });
  const submit = async () => {
    const height = f.height ? Number(f.height) : null;
    if (height !== null && (height < 120 || height > 230)) return tell('قد درست نیست', 'قد را به سانتی‌متر بنویس، مثلاً ۱۷۰.');
    const prompts = f.prompts.filter((x): x is { id: string; answer: string } => !!x.id && !!x.answer.trim());
    if (await save({ ...f, height, prompts })) router.back();
  };
  const optional = (label: string, key: 'education' | 'smoking' | 'marital' | 'children', options: Option[]) =>
    <Picker label={label} options={options} value={f[key]} onChange={(v) => set({ [key]: v })} clearable />;
  return (
    <Page title="ویرایش پروفایل" footer={<Button title="ذخیره" busy={busy} disabled={f.name.trim().length < 2} onPress={submit} />}>
      <View style={{ gap: 8 }}><Txt kind="heading">عکس‌ها</Txt><PhotoGrid /></View>
      <Field label="نام یا نام مستعار" value={f.name} onChangeText={(name) => set({ name })} count={30} />
      <Field label="معرفی کوتاه" value={f.bio} onChangeText={(bio) => set({ bio })} multiline count={500} hint="شماره، آی‌دی و محل دقیق کار یا خانه را ننویس." />
      {f.prompts.map((x, i) => (
        <View key={i} style={{ gap: 10 }}>
          <Picker label={`پرسش ${fa(i + 1)}`} options={cat.prompts.filter((o) => o.id === x.id || !f.prompts.some((y) => y.id === o.id))} value={x.id} onChange={(id) => prompt(i, { id })} clearable />
          {!!x.id && <Field label="جواب" value={x.answer} onChangeText={(answer) => prompt(i, { answer })} multiline count={200} />}
        </View>))}
      <View style={{ gap: 8 }}><Txt kind="heading">علاقه‌ها ({fa(f.interests.length)} از ۱۰)</Txt>
        <Choices options={cat.interests} value={f.interests} onChange={(id) => set({ interests: f.interests.includes(id) ? f.interests.filter((v) => v !== id) : [...f.interests, id].slice(0, 10) })} /></View>
      <View style={{ gap: 8 }}><Txt kind="heading">هدفم</Txt><Choices options={cat.intents} value={[f.intent]} onChange={(intent) => set({ intent })} /></View>
      <View style={{ gap: 8 }}><Txt kind="heading">می‌خواهم آشنا شوم با</Txt><Choices options={cat.seeking} value={[f.seeking]} onChange={(seeking) => set({ seeking })} /></View>
      <Picker label="شهر" options={cat.cities} value={f.city} onChange={(city) => city && set({ city })} />
      <Field label="شغل" value={f.job} onChangeText={(job) => set({ job })} count={60} hint="عنوان شغل کافی است؛ نام محل کار را ننویس." />
      <Field label="قد (سانتی‌متر)" value={fa(f.height)} onChangeText={(v) => set({ height: latin(v).replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" />
      {optional('تحصیلات', 'education', cat.education)}{optional('وضعیت تأهل', 'marital', cat.marital)}{optional('فرزند', 'children', cat.children)}{optional('سیگار', 'smoking', cat.smoking)}
    </Page>
  );
}
