import { useState } from 'react';
import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { api, clearSession, errorText } from '@/lib/api';
import { fa } from '@/lib/fa';
import { useMe, useSession } from '@/lib/session';
import { ask, Button, Field, Group, Page, Row, Sheet, tell, Txt } from '@/ui/kit';

export default function Account() {
  const { signOut } = useSession();
  const { data: me } = useMe();
  const [deleting, setDeleting] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const exportData = async () => {
    setBusy(true);
    try {
      const json = JSON.stringify(await api('GET', '/me/export'), null, 2);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        Object.assign(document.createElement('a'), { href: url, download: 'anar-data.json' }).click();
      } else if (Platform.OS === 'ios') {
        const file = new File(Paths.cache, 'anar-data.json');
        file.create({ overwrite: true }); file.write(json);
        try { await Share.share({ url: file.uri }); } finally { file.delete(); }
      } else await Share.share({ message: json });
    } catch (e) { await tell('آماده نشد', errorText(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api('DELETE', '/me', { confirm: 'حذف' }); setDeleting(false); await clearSession(); } catch (e) { setDeleting(false); await tell('حذف نشد', errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Page title="حساب و داده‌های من">
      <Group>
        <Row icon="call-outline" title="شماره‌ی ورود" note={`\u2066${fa(me?.phone ?? '')}\u2069`} />
        <Row icon="download-outline" title="دریافت نسخه‌ی داده‌های من" note="پروفایل، پسندها و پیام‌هایی که نوشته‌ای" onPress={busy ? undefined : exportData} />
        <Row icon="log-out-outline" title="خروج از حساب" onPress={async () => { if (await ask({ title: 'خارج می‌شوی؟', yes: 'خروج' })) await signOut(); }} />
        <Row icon="trash-outline" danger title="حذف حساب" onPress={() => setDeleting(true)} />
      </Group>
      <Sheet open={deleting} onClose={() => setDeleting(false)} title="حذف حساب">
        <Txt>پروفایل، عکس‌ها، پسندها، آشنایی‌ها و همه‌ی پیام‌هایت همین حالا پاک می‌شوند و برنمی‌گردند. اگر گزارشی درباره‌ات باز باشد، خود گزارش تا پایان بررسی می‌ماند.</Txt>
        <Txt color="dim">اگر فقط استراحت می‌خواهی، «پنهان کردن پروفایل» در حریم خصوصی کافی است.</Txt>
        <Field label="برای تأیید بنویس: حذف" value={word} onChangeText={setWord} />
        <Button tone="danger" title="حذف همیشگی حساب" busy={busy} disabled={word.trim() !== 'حذف'} onPress={remove} />
      </Sheet>
    </Page>
  );
}
