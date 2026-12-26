import { View } from 'react-native';
import { Link, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Logo, Txt, type IconName } from '@/ui/kit';
import { font, useColors } from '@/lib/theme';

const promises: [IconName, string][] = [
  ['location-outline', 'موقعیت مکانی‌ات را نمی‌گیریم؛ فقط شهرت را می‌پرسیم.'],
  ['lock-closed-outline', 'می‌توانی عکس‌هایت را تا وقت آشنایی دوطرفه تار نگه داری.'],
  ['eye-off-outline', 'می‌توانی از شماره‌های آشنا پنهان بمانی.'],
];
export default function Welcome() {
  const c = useColors();
  const i = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: '#A3123F' }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: i.top, paddingHorizontal: 28 }}>
        <Logo size={128} onRed />
        <Txt kind="hero" style={{ color: '#fff', fontSize: 52, lineHeight: 80 }}>انار</Txt>
        <Txt center style={{ color: '#FFE3EB', fontSize: 18, lineHeight: 32 }}>آشنایی جدی، بی‌آن‌که حریم خصوصی‌ات را گرو بگذاری.</Txt>
      </View>
      <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 26, paddingBottom: 20 + i.bottom, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {promises.map(([icon, text]) => <View key={icon} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Icon name={icon} color="teal" /><Txt style={{ flex: 1 }}>{text}</Txt></View>)}
        <Button title="شروع با شماره‌ی موبایل" onPress={() => router.push('/login')} style={{ marginTop: 6 }} />
        <Txt kind="small" color="dim" center>
          فقط برای ۱۸ سال به بالا. با ادامه، <Link href="/legal?doc=terms" style={{ fontFamily: font.bold, color: c.ink, textDecorationLine: 'underline' }}>قوانین</Link> و <Link href="/legal?doc=privacy" style={{ fontFamily: font.bold, color: c.ink, textDecorationLine: 'underline' }}>حریم خصوصی</Link> را می‌پذیری.
        </Txt>
      </View>
    </View>
  );
}
