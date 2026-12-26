import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api, errorText } from '@/lib/api';
import { fa } from '@/lib/fa';
import { Button, Field, IconButton, Notice, Page, Row, State, tell, Txt } from '@/ui/kit';

export default function HideFrom() {
  const q = useQuery({ queryKey: ['phone-blocks'], queryFn: () => api<{ id: string; hint: string }[]>('GET', '/me/phone-blocks') });
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true); setError(undefined);
    try { await api('POST', '/me/phone-blocks', { phone }); setPhone(''); await q.refetch(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const remove = async (id: string) => { try { await api('DELETE', `/me/phone-blocks/${id}`); await q.refetch(); } catch (e) { await tell('حذف نشد', errorText(e)); } };
  return (
    <Page title="پنهان ماندن از آشناها">
      <Txt color="dim">شماره‌ی همکار، فامیل یا هر کسی را که نمی‌خواهی این‌جا تو را ببیند بنویس. اگر عضو باشد یا بعداً عضو شود، همدیگر را نمی‌بینید.</Txt>
      <Field label="شماره‌ی موبایل" value={phone} onChangeText={(v) => { setPhone(v); setError(undefined); }} ltr keyboardType="phone-pad" error={error} onSubmitEditing={add} />
      <Button title="پنهانم کن" busy={busy} disabled={phone.trim().length < 8} onPress={add} />
      <Notice>به دفترچه‌ی تلفنت دسترسی نمی‌گیریم. خود شماره‌ها ذخیره نمی‌شوند؛ فقط اثر رمزی و دو رقم آخرشان می‌ماند. نمی‌گوییم که آن شماره عضو هست یا نه.</Notice>
      {q.isPending ? <State busy /> : <View>{q.data?.map((b) => <Row key={b.id} icon="eye-off-outline" title={`شماره‌ی پایان‌یافته به ${fa(b.hint)}`} right={<IconButton name="trash-outline" label={`حذف شماره‌ی پایان‌یافته به ${b.hint}`} onPress={() => remove(b.id)} />} />)}</View>}
    </Page>
  );
}
