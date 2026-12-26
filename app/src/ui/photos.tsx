import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorText, uploadImage } from '@/lib/api';
import { useMe } from '@/lib/session';
import { useColors } from '@/lib/theme';
import { ask, Icon, IconButton, tell, Txt } from './kit';
import { Photo } from './profile';

const STATUS = { pending: 'در انتظار بررسی', rejected: 'رد شد', approved: '' };

export function PhotoGrid() {
  const c = useColors();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [busy, setBusy] = useState(false);
  const photos = me?.photos ?? [];
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); await qc.invalidateQueries({ queryKey: ['me'] }); } catch (e) { await tell('انجام نشد', errorText(e)); } finally { setBusy(false); }
  };
  const add = async () => {
    // The system picker hands over only the chosen photo; the app never gets access to the gallery.
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: true, aspect: [4, 5], exif: false });
    if (!r.canceled) await act(() => uploadImage('/me/photos', r.assets[0]!.uri));
  };
  const remove = async (id: string) => { if (await ask({ title: 'این عکس حذف شود؟', yes: 'حذف عکس', danger: true })) await act(() => api('DELETE', `/me/photos/${id}`)); };
  const first = (id: string) => act(() => api('PUT', '/me/photos/order', { ids: [id, ...photos.filter((p) => p.id !== id).map((p) => p.id)] }));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 10 }}>
      {photos.map((p, i) => (
        <View key={p.id} style={{ width: '31%' }}>
          <Photo path={p.url} radius={22} label={`عکس ${i + 1} تو`} />
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            <IconButton size={44} name={i === 0 ? 'star' : 'star-outline'} label={i === 0 ? 'عکس اصلی' : 'عکس اصلی شود'} disabled={busy || i === 0} onPress={() => first(p.id)} />
            <IconButton size={44} name="trash-outline" label="حذف عکس" disabled={busy} onPress={() => remove(p.id)} />
          </View>
          {p.status !== 'approved' && <Txt kind="small" center color={p.status === 'rejected' ? 'red' : 'dim'}>{STATUS[p.status]}</Txt>}
        </View>))}
      {photos.length < 6 && (
        <Pressable accessibilityRole="button" accessibilityLabel="افزودن عکس" disabled={busy} onPress={add}
          style={{ width: '31%', aspectRatio: 0.8, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.redLine, backgroundColor: c.redSoft, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          {busy ? <ActivityIndicator color={c.red} /> : <><Icon name="add" size={30} color="red" /><Txt kind="small" color="red">افزودن عکس</Txt></>}
        </Pressable>)}
    </View>
  );
}
