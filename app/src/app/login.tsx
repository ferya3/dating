import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { api, errorText } from '@/lib/api';
import { fa, latin } from '@/lib/fa';
import { useSession } from '@/lib/session';
import { Button, Field, Page, Txt } from '@/ui/kit';

const device = Platform.OS === 'ios' ? 'آیفون' : Platform.OS === 'android' ? 'گوشی اندرویدی' : 'مرورگر';

export default function Login() {
  const { signIn } = useSession();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const act = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError(undefined);
    try { await fn(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const request = () => act(async () => {
    const r = await api<{ retryAfter: number }>('POST', '/auth/code', { phone });
    setSent(true); setCode(''); setWait(r.retryAfter);
  });
  const verify = (value: string) => act(async () => { await signIn(await api('POST', '/auth/verify', { phone, code: value, device })); });
  const onCode = (v: string) => { const d = latin(v).replace(/\D/g, '').slice(0, 6); setCode(d); setError(undefined); if (d.length === 6) verify(d); };

  if (!sent) return (
    <Page title="شماره‌ی موبایلت" footer={<Button title="فرستادن کد" busy={busy} disabled={latin(phone).replace(/\D/g, '').length < 8} onPress={request} />}>
      <Txt color="dim">یک کد شش‌رقمی پیامک می‌کنیم. شماره‌ات را رمزشده نگه می‌داریم و هیچ عضوی آن را نمی‌بیند.</Txt>
      <Field label="شماره‌ی موبایل" value={phone} onChangeText={(v) => { setPhone(v); setError(undefined); }} placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷" ltr autoFocus keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber"
        error={error} hint="خارج از ایران: شماره را با + و کد کشور بنویس." onSubmitEditing={request} />
    </Page>);
  return (
    <Page title="کد پیامک‌شده" footer={<>
      <Button title="ورود" busy={busy} disabled={code.length < 6} onPress={() => verify(code)} />
      <Button tone="plain" title={wait > 0 ? `فرستادن دوباره تا ${fa(wait)} ثانیه‌ی دیگر` : 'فرستادن دوباره‌ی کد'} disabled={wait > 0 || busy} onPress={request} />
    </>}>
      <Txt color="dim">کد را به شماره‌ی {'\u2066'}{fa(latin(phone))}{'\u2069'} فرستادیم. این کد را به هیچ‌کس نده؛ ما هم هیچ‌وقت آن را نمی‌پرسیم.</Txt>
      <Field label="کد شش‌رقمی" value={fa(code)} onChangeText={onCode} ltr autoFocus keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" error={error}
        style={{ fontSize: 26, letterSpacing: 8, textAlign: 'center', lineHeight: undefined }} />
      <Button tone="plain" title="شماره را اشتباه زدم" onPress={() => { setSent(false); setError(undefined); }} />
    </Page>);
}
