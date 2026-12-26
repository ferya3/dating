import { View } from 'react-native';
import { Link, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Logo, Txt, type IconName } from '@/ui/kit';
import { Appear, Glass, Screen } from '@/ui/glass';
import { font, useColors } from '@/lib/theme';

const promises: [IconName, string][] = [
  ['location', 'موقعیت مکانی‌ات را نمی‌گیریم؛ فقط شهرت را می‌پرسیم.'],
  ['lock-closed', 'می‌توانی عکس‌هایت را تا وقت آشنایی دوطرفه تار نگه داری.'],
  ['eye-off', 'می‌توانی از شماره‌های آشنا پنهان بمانی.'],
];
export default function Welcome() {
  const c = useColors();
  const i = useSafeAreaInsets();
  const link = { fontFamily: font.bold, color: c.ink };
  return (
    <Screen strong>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingTop: i.top + 20, paddingBottom: i.bottom + 18 }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Appear style={{ alignItems: 'center' }}>
            <Glass radius={48} style={{ padding: 30, boxShadow: '0 24px 90px rgba(255,20,50,0.55)' }}><Logo size={118} /></Glass>
            <Txt kind="hero" style={{ fontSize: 60, lineHeight: 92, marginTop: 14 }}>انار</Txt>
            <Txt center style={{ fontSize: 18, lineHeight: 32 }}>آشنایی، بی‌آن‌که حریم خصوصی‌ات را گرو بگذاری.</Txt>
          </Appear>
        </View>
        <View style={{ gap: 14 }}>
          <Glass radius={30} style={{ padding: 20, gap: 14 }}>
            {promises.map(([icon, text]) => <View key={icon} style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}><Icon name={icon} size={19} color="red" /><Txt kind="small" style={{ flex: 1 }}>{text}</Txt></View>)}
          </Glass>
          <Button title="شروع با شماره‌ی موبایل" onPress={() => router.push('/login')} />
          <Txt kind="small" color="dim" center>فقط برای ۱۸ سال به بالا. با ادامه، <Link href="/legal?doc=terms" style={link}>قوانین</Link> و <Link href="/legal?doc=privacy" style={link}>حریم خصوصی</Link> را می‌پذیری.</Txt>
        </View>
      </View>
    </Screen>
  );
}
