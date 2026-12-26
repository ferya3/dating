import { useState } from 'react';
import { Share } from 'react-native';
import { fa } from '@/lib/fa';
import { useMatches } from '@/lib/session';
import { Button, Field, Notice, Page, Picker, tell, Txt } from '@/ui/kit';

export default function DatePlan() {
  const matches = useMatches().data ?? [];
  const [id, setId] = useState<string | null>(null);
  const [place, setPlace] = useState('');
  const [when, setWhen] = useState('');
  const [back, setBack] = useState('');
  const person = matches.find((m) => m.id === id)?.person;
  const message = ['می‌روم سر قرار و خواستم خبر داشته باشی.', person && `با: ${person.name}، ${fa(person.age)} ساله (از برنامه‌ی انار)`, `کجا: ${place.trim()}`, `کی: ${when.trim()}`, back.trim() && `اگر تا ${back.trim()} خبری ندادم، زنگ بزن.`].filter(Boolean).join('\n');
  const send = async () => { try { await Share.share({ message }); } catch { await tell('فرستادن ممکن نشد', message); } };
  return (
    <Page title="خبر دادن قرار" footer={<Button title="فرستادن برای دوست" icon="paper-plane-outline" disabled={!place.trim() || !when.trim()} onPress={send} />}>
      <Txt color="dim">یک پیام آماده می‌سازیم تا با هر پیام‌رسانی که داری برای دوستت بفرستی.</Txt>
      {matches.length > 0 && <Picker label="با چه کسی" options={matches.map((m) => ({ id: m.id, label: `${m.person.name}، ${fa(m.person.age)}` }))} value={id} onChange={setId} clearable />}
      <Field label="کجا" value={place} onChangeText={setPlace} placeholder="مثلاً کافه‌ی …، خیابان …" count={150} />
      <Field label="کی" value={when} onChangeText={setWhen} placeholder="مثلاً پنج‌شنبه ساعت ۵ عصر" count={80} />
      <Field label="تا کی خبر می‌دهی (اختیاری)" value={back} onChangeText={setBack} placeholder="مثلاً ساعت ۸ شب" count={60} />
      <Notice>این اطلاعات از گوشی تو بیرون نمی‌رود، مگر به کسی که خودت برایش می‌فرستی. انار آن را ذخیره نمی‌کند.</Notice>
    </Page>
  );
}
