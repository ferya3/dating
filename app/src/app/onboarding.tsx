import { useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError, errorText } from '@/lib/api';
import { ageOf, fa, jalaliToIso, latin, MONTHS } from '@/lib/fa';
import { useCatalog, useMe, useSession } from '@/lib/session';
import { useColors } from '@/lib/theme';
import { ask, Button, Choices, Field, Notice, Page, Picker, State, Txt } from '@/ui/kit';
import { Screen } from '@/ui/glass';
import { PhotoGrid } from '@/ui/photos';

const titles = ['خودت را معرفی کن', 'دنبال چه هستی؟', 'چه چیزهایی دوست داری؟', 'یک جمله از خودت', 'عکس‌هایت'];

export default function Onboarding() {
  const c = useColors();
  const qc = useQueryClient();
  const { signOut, setSettingUp } = useSession();
  const cat = useCatalog().data!;
  const { data: me } = useMe();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [underage, setUnderage] = useState(false);
  const [f, setF] = useState({ name: '', d: '', m: null as string | null, y: '', gender: '', seeking: '', intent: '', city: null as string | null, interests: [] as string[], prompt: null as string | null, answer: '' });
  const set = (p: Partial<typeof f>) => { setF((x) => ({ ...x, ...p })); setError(undefined); };
  const birth = f.m && f.y.length === 4 ? jalaliToIso(Number(f.y), Number(f.m), Number(f.d)) : null;
  const age = birth ? ageOf(birth) : null;

  if (underage) return (
    <Screen>
      <State icon="time-outline" title="انار برای ۱۸ سال به بالا است" note="فعلاً نمی‌توانیم برایت حساب بسازیم. اگر کسی در اینترنت اذیتت می‌کند یا از تو عکس می‌خواهد، با ۱۲۳ (اورژانس اجتماعی) یا یک بزرگ‌تر مورد اعتماد حرف بزن." action={{ title: 'خروج', onPress: signOut }} />
    </Screen>);

  const ready = [
    f.name.trim().length >= 2 && age !== null && age >= 0 && age <= 100 && !!f.gender && !!f.city, !!f.seeking && !!f.intent, true, !f.prompt || !!f.answer.trim(), true][step];

  const create = async () => {
    if (!await ask({ title: `${fa(age!)} ساله‌ای؟`, body: `تاریخ تولدت ${fa(Number(f.d))} ${MONTHS[Number(f.m) - 1]} ${fa(f.y)} است. تاریخ تولد و جنسیت بعداً عوض نمی‌شوند.`, yes: 'بله، درست است' })) return;
    setBusy(true); setSettingUp(true);
    try {
      await api('POST', '/me/profile', {
        name: f.name, birth_date: birth, gender: f.gender, seeking: f.seeking, intent: f.intent, city: f.city, interests: f.interests,
        prompts: f.prompt ? [{ id: f.prompt, answer: f.answer }] : [],
      });
      setStep(4);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'underage') setUnderage(true);
      // Already created on an earlier try whose answer was lost.
      else if (e instanceof ApiError && e.code === 'exists') setStep(4);
      else { setSettingUp(false); setError(errorText(e)); }
    } finally { setBusy(false); }
  };
  const finish = async () => { setBusy(true); await qc.invalidateQueries({ queryKey: ['me'] }); setSettingUp(false); };

  return (
    <Page key={step} title={titles[step]} back={false} footer={<>
      {error && <Txt kind="small" color="red" center>{error}</Txt>}
      <Button title={step === 3 ? 'ساختن پروفایل' : step === 4 ? (me?.photos.length ? 'ورود به انار' : 'فعلاً بدون عکس') : 'ادامه'} busy={busy} disabled={!ready} onPress={step === 3 ? create : step === 4 ? finish : () => setStep(step + 1)} />
      {step > 0 && step < 4 && <Button tone="plain" title="مرحله‌ی قبل" onPress={() => setStep(step - 1)} />}
      {step === 0 && <Button tone="plain" title="خروج از این شماره" onPress={signOut} />}
    </>}>
      <View accessibilityLabel={`مرحله‌ی ${fa(step + 1)} از ۵`} style={{ flexDirection: 'row', gap: 6 }}>
        {titles.map((t, i) => <View key={t} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= step ? c.fill : c.glassStrong }} />)}
      </View>
      {step === 0 && <>
        <Field label="نام یا نام مستعار" value={f.name} onChangeText={(name) => set({ name })} count={30} hint="لازم نیست نام خانوادگی بنویسی." autoComplete="off" />
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}><Field label="روز تولد" value={fa(f.d)} onChangeText={(v) => set({ d: latin(v).replace(/\D/g, '').slice(0, 2) })} keyboardType="number-pad" /></View>
            <View style={{ flex: 1.5 }}><Picker label="ماه" options={MONTHS.map((label, i) => ({ id: String(i + 1), label }))} value={f.m} onChange={(m) => set({ m })} /></View>
            <View style={{ flex: 1.2 }}><Field label="سال" placeholder="۱۳۷۵" value={fa(f.y)} onChangeText={(v) => set({ y: latin(v).replace(/\D/g, '').slice(0, 4) })} keyboardType="number-pad" /></View>
          </View>
          <Txt kind="small" color={f.y.length === 4 && f.m && f.d && !birth ? 'red' : 'dim'}>
            {f.y.length === 4 && f.m && f.d && !birth ? 'این تاریخ وجود ندارد.' : age !== null ? `${fa(age)} ساله. دیگران فقط سنت را می‌بینند.` : 'دیگران فقط سنت را می‌بینند، نه تاریخ تولد را.'}
          </Txt>
        </View>
        <View style={{ gap: 8 }}><Txt kind="heading">من</Txt><Choices options={cat.genders} value={[f.gender]} onChange={(gender) => set({ gender })} /></View>
        <Picker label="شهر" options={cat.cities} value={f.city} onChange={(city) => set({ city })} />
      </>}
      {step === 1 && <>
        <View style={{ gap: 8 }}><Txt kind="heading">می‌خواهم آشنا شوم با</Txt><Choices options={cat.seeking} value={[f.seeking]} onChange={(seeking) => set({ seeking })} /><Txt kind="small" color="dim">این انتخاب در پروفایلت نشان داده نمی‌شود.</Txt></View>
        <View style={{ gap: 8 }}><Txt kind="heading">هدفم</Txt><Choices options={cat.intents} value={[f.intent]} onChange={(intent) => set({ intent })} /><Txt kind="small" color="dim">هدفت را همه می‌بینند تا سوءتفاهمی پیش نیاید.</Txt></View>
      </>}
      {step === 2 && <>
        <Txt color="dim">تا ۱۰ مورد. علاقه‌های مشترک را به هردوتان نشان می‌دهیم.</Txt>
        <Choices options={cat.interests} value={f.interests} onChange={(id) => set({ interests: f.interests.includes(id) ? f.interests.filter((x) => x !== id) : [...f.interests, id].slice(0, 10) })} />
      </>}
      {step === 3 && <>
        <Txt color="dim">یک جواب کوتاه و واقعی بهترین شروع گفتگو است. می‌توانی این مرحله را خالی بگذاری.</Txt>
        <Picker label="پرسش" options={cat.prompts} value={f.prompt} onChange={(prompt) => set({ prompt })} clearable />
        {f.prompt && <Field label="جواب تو" value={f.answer} onChangeText={(answer) => set({ answer })} multiline count={200} />}
      </>}
      {step === 4 && <>
        <PhotoGrid />
        <Txt color="dim">تا دست‌کم یک عکس تأییدشده نداشته باشی، به دیگران نشان داده نمی‌شوی.</Txt>
        <Notice>مکان و مشخصات گوشی از داخل فایل عکس پاک می‌شود. عکسی نگذار که پلاک خانه، محل کار یا کارت شناسایی در آن پیدا باشد.</Notice>
      </>}
    </Page>
  );
}
