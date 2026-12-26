import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import { lockEnabled, setLock } from '@/lib/lock';
import { useSaveProfile } from '@/lib/save';
import { useMe } from '@/lib/session';
import { Page, Row, tell, Toggle, Txt } from '@/ui/kit';

export default function Privacy() {
  const p = useMe().data!.profile!;
  const { save } = useSaveProfile();
  const [locked, setLocked] = useState(false);
  useEffect(() => { lockEnabled().then(setLocked); }, []);
  const lock = async (v: boolean) => {
    if (await setLock(v)) setLocked(v);
    else if (v) await tell('قفل فعال نشد', 'اول در تنظیمات گوشی رمز، اثر انگشت یا تشخیص چهره بگذار و بعد دوباره امتحان کن.');
  };
  return (
    <Page title="حریم خصوصی">
      <View><Txt kind="heading">چه کسی مرا ببیند</Txt>
        <Toggle title="عکس‌های خصوصی" note="عکس‌هایت تا آشنایی دوطرفه تار می‌مانند. نسخه‌ی اصلی اصلاً به گوشی دیگران فرستاده نمی‌شود." value={p.private_photos} onChange={(v) => save({ private_photos: v })} />
        <Toggle title="حالت ناشناس" note="فقط کسانی تو را می‌بینند که خودت پسندیده باشی." value={p.incognito} onChange={(v) => save({ incognito: v })} />
        <Toggle title="پنهان کردن پروفایل" note="از پیشنهادها بیرون می‌روی. گفتگوهایت می‌مانند." value={p.hidden} onChange={(v) => save({ hidden: v })} />
        <Row icon="people-outline" title="پنهان ماندن از آشناها" note="با شماره‌ی موبایلشان" onPress={() => router.push('/hide-from')} />
        <Row icon="ban-outline" title="مسدودشده‌ها" onPress={() => router.push('/blocked')} />
      </View>
      <View><Txt kind="heading">چه چیزی دیده شود</Txt>
        <Toggle title="«این روزها فعال»" note="ساعت دقیق آنلاین بودن هیچ‌وقت نشان داده نمی‌شود." value={p.show_active} onChange={(v) => save({ show_active: v })} />
        <Toggle title="«دیده شد» در گفتگو" note="اگر خاموشش کنی، مال دیگران را هم نمی‌بینی." value={p.read_receipts} onChange={(v) => save({ read_receipts: v })} />
      </View>
      {Platform.OS !== 'web' && <View><Txt kind="heading">روی این گوشی</Txt>
        <Toggle title="قفل برنامه" note="باز کردن انار با اثر انگشت، چهره یا رمز گوشی." value={locked} onChange={lock} />
        <Txt kind="small" color="dim" style={{ marginTop: 10 }}>گرفتن اسکرین‌شات از پروفایل‌ها و گفتگوها بسته است. با این حال هیچ برنامه‌ای جلوی عکس گرفتن با یک گوشی دیگر را نمی‌گیرد.</Txt></View>}
    </Page>
  );
}
