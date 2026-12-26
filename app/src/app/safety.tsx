import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { useMe } from '@/lib/session';
import { Glass } from '@/ui/glass';
import { Group, Icon, Notice, Page, Row, tell, Txt } from '@/ui/kit';
import { fa } from '@/lib/fa';

const call = (n: string) => () => Linking.openURL(`tel:${n}`).catch(() => tell('تماس برقرار نشد', `شماره را خودت بگیر: ${fa(n)}`));
const blocks: [string, string[]][] = [
  ['نشانه‌های کلاهبرداری', ['زود ابراز عشق می‌کند ولی از تماس تصویری یا دیدار طفره می‌رود.', 'ماجرای ناگهانی دارد: بیماری، گمرک، بلیت، حساب مسدود؛ و پول می‌خواهد.', 'سرمایه‌گذاری یا رمزارز «مطمئن» پیشنهاد می‌کند.', 'کد پیامک‌شده، عکس کارت بانکی یا کارت ملی می‌خواهد.', 'اصرار دارد فوراً به پیام‌رسان دیگری بروید.']],
  ['قبل از قرار اول', ['یک تماس تصویری کوتاه بگیرید.', 'جای عمومی و شلوغ، در روز؛ نه خانه، نه خودرو، نه بیرون شهر.', 'به یک دوست بگو کجا، کی و با چه کسی.', 'خودت برو و خودت برگرد. آدرس خانه و محل کار را نگو.', 'نوشیدنی‌ات را تنها نگذار. هر وقت حس خوبی نداشتی، برو؛ توضیح بدهکار نیستی.']],
  ['اگر کسی با عکس یا پیام تهدیدت کرد', ['پول نده؛ پرداخت معمولاً تهدید را بیشتر می‌کند.', 'جوابش را نده و هیچ پیامی را پاک نکن. از شماره‌ها و حساب‌ها یادداشت بردار.', 'این‌جا گزارش بده: پیام‌ها حتی اگر او آشنایی را پایان دهد تا ۳۰ روز برای گزارش می‌مانند.', 'با پلیس فتا یا یک آدم مورد اعتماد حرف بزن. تقصیر تو نیست.']],
];
export default function Safety() {
  const { data: me } = useMe();
  return (
    <Page title="ایمنی و کمک فوری">
      <Group title="تماس فوری (داخل ایران)">
        <Row danger icon="call-outline" title="۱۱۰ پلیس" onPress={call('110')} /><Row danger icon="call-outline" title="۱۱۵ اورژانس" onPress={call('115')} />
        <Row danger icon="call-outline" title="۱۲۳ اورژانس اجتماعی" note="خشونت، آزار، بحران شخصی" onPress={call('123')} /><Row icon="call-outline" title="۰۹۶۳۸۰ پلیس فتا" note="اخاذی و جرم اینترنتی" onPress={call('096380')} />
      </Group>
      <Txt kind="small" color="dim">در اروپا و ترکیه ۱۱۲، در آمریکا و کانادا ۹۱۱، در امارات ۹۹۹، در استرالیا ۰۰۰.</Txt>
      {me?.profile && <Group><Row icon="calendar-outline" title="خبر دادن قرار به یک دوست" onPress={() => router.push('/date-plan')} /></Group>}
      {blocks.map(([title, items]) => (
        <Glass key={title} radius={28} style={{ padding: 22, gap: 12 }}><Txt kind="heading">{title}</Txt>
          {items.map((t) => <View key={t} style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 5 }}><Icon name="checkmark-circle" size={18} color="red" /></View><Txt style={{ flex: 1 }}>{t}</Txt></View>)}</Glass>))}
      <Notice>برای گزارش یا مسدود کردن کسی، منوی سه‌نقطه را بالای پروفایل یا گفتگویش بزن.</Notice>
    </Page>
  );
}
