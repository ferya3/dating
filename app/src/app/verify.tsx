import { useState } from 'react';
import { Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorText, uploadImage } from '@/lib/api';
import { Glass } from '@/ui/glass';
import { ask, Button, Icon, Notice, Page, tell, Txt } from '@/ui/kit';

export default function Verify() {
  const qc = useQueryClient();
  const [pose, setPose] = useState<string>();
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { setPose(undefined); await tell('انجام نشد', errorText(e)); } finally { setBusy(false); } };
  const start = () => act(async () => setPose((await api<{ pose: string }>('POST', '/me/verification')).pose));
  const shoot = () => act(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { if (await ask({ title: 'دوربین در دسترس نیست', body: 'برای سلفی، اجازه‌ی دوربین را در تنظیمات گوشی فعال کن.', yes: 'باز کردن تنظیمات' })) await Linking.openSettings(); return; }
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: ImagePicker.CameraType.front, quality: 0.8, exif: false });
    if (r.canceled) return;
    await uploadImage('/me/verification/photo', r.assets[0]!.uri);
    await qc.invalidateQueries({ queryKey: ['me'] });
    await tell('سلفی‌ات رسید', 'نتیجه را در بخش «من» می‌بینی.');
    router.back();
  });
  return (
    <Page title="تأیید هویت" footer={pose ? <Button title="گرفتن سلفی" icon="camera-outline" busy={busy} onPress={shoot} /> : <Button title="شروع" busy={busy} onPress={start} />}>
      {pose ? <Glass radius={34} style={{ alignItems: 'center', gap: 16, paddingVertical: 44, paddingHorizontal: 24 }}><Icon name="happy-outline" size={92} color="red" /><Txt kind="title" center>{pose}</Txt><Txt color="dim" center>در همین حالت سلفی بگیر. ۱۰ دقیقه وقت داری.</Txt></Glass> : <>
        <Txt>یک سلفی در حالتی که همان لحظه می‌گوییم می‌گیری. یک نفر از تیم بررسی آن را با عکس‌های پروفایلت مقایسه می‌کند و کنار نامت نشان سپر می‌آید.</Txt>
        <Notice>کارت ملی نمی‌خواهیم. سلفی‌ات رمزشده نگه داشته می‌شود، هیچ عضوی آن را نمی‌بیند و بعد از بررسی پاک می‌شود. اگر بررسی نشود هم حداکثر تا ۱۴ روز بعد پاک می‌شود.</Notice>
        <Txt color="dim">این نشان یعنی صاحب عکس‌ها همین شخص است. درباره‌ی نیت، شغل یا تأهل او چیزی نمی‌گوید.</Txt></>}
    </Page>
  );
}
