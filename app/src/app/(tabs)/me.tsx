import { View } from 'react-native';
import { router } from 'expo-router';
import { fa } from '@/lib/fa';
import { useLabels, useMe } from '@/lib/session';
import { Button, Group, Notice, Page, Row, Txt } from '@/ui/kit';
import { Avatar } from '@/ui/profile';

export default function MeTab() {
  const { data: me } = useMe();
  const label = useLabels();
  const p = me?.profile;
  if (!p) return null;
  const go = (to: string) => () => router.push(to as '/');
  return (
    <Page tab="me">
      <View style={{ alignItems: 'center', gap: 14, paddingTop: 12 }}>
        <Avatar ring size={150} person={{ name: p.name, photos: me.photos[0] ? [me.photos[0].url] : [] }} />
        <View style={{ alignItems: 'center' }}><Txt kind="hero">{p.name}، {fa(p.age)}</Txt><Txt color="dim">{label('cities', p.city)} · {label('intents', p.intent)}</Txt></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} icon="create-outline" title="ویرایش" onPress={go('/edit')} /><Button style={{ flex: 1 }} tone="soft" icon="eye-outline" title="پیش‌نمایش" onPress={go('/preview')} /></View>
      {me.warnings > 0 && <Notice tone="warn" action={{ title: 'خواندن قوانین', onPress: go('/legal?doc=terms') }}>تا حالا {fa(me.warnings)} تذکر گرفته‌ای. تکرار تخلف به بسته شدن حساب می‌رسد.</Notice>}
      <Group>
        <Row icon="shield-checkmark-outline" title="تأیید هویت با سلفی" note={{ verified: 'تأیید شده', pending: 'در حال بررسی', none: 'نشان اعتماد کنار نامت' }[me.verification]} onPress={me.verification === 'none' ? go('/verify') : undefined} />
        <Row icon="medkit-outline" title="ایمنی و کمک فوری" note="نشانه‌های کلاهبرداری، شماره‌های اضطراری" onPress={go('/safety')} />
        <Row icon="calendar-outline" title="خبر دادن قرار به یک دوست" onPress={go('/date-plan')} />
      </Group>
      <Group>
        <Row icon="lock-closed-outline" title="حریم خصوصی" onPress={go('/privacy')} />
        <Row icon="phone-portrait-outline" title="دستگاه‌های واردشده" onPress={go('/devices')} />
        <Row icon="person-circle-outline" title="حساب و داده‌های من" note="دریافت نسخه‌ی داده‌ها، خروج، حذف حساب" onPress={go('/account')} />
        <Row icon="document-text-outline" title="قوانین و حریم خصوصی" onPress={go('/legal?doc=terms')} />
      </Group>
    </Page>
  );
}
