import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api, errorText } from '@/lib/api';
import { clock, day } from '@/lib/fa';
import { ask, Notice, Page, Row, State, tell } from '@/ui/kit';

type Session = { id: string; device: string; createdAt: string; lastUsedAt: string; current: boolean };
export default function Devices() {
  const q = useQuery({ queryKey: ['sessions'], queryFn: () => api<Session[]>('GET', '/me/sessions'), staleTime: 0 });
  const end = async (s: Session) => {
    if (!await ask({ title: 'این دستگاه خارج شود؟', yes: 'خارج کن', danger: true })) return;
    try { await api('DELETE', `/me/sessions/${s.id}`); await q.refetch(); } catch (e) { await tell('انجام نشد', errorText(e)); }
  };
  return (
    <Page title="دستگاه‌های واردشده">
      <Notice>اگر دستگاهی را نمی‌شناسی، خارجش کن. دسترسی‌اش همان لحظه قطع می‌شود.</Notice>
      {q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} />
        : <View>{q.data.map((s) => <Row key={s.id} icon="phone-portrait-outline" title={(s.device || 'دستگاه ناشناس') + (s.current ? ' (همین دستگاه)' : '')} note={`آخرین استفاده: ${day(s.lastUsedAt)} ${clock(s.lastUsedAt)}`} onPress={s.current ? undefined : () => end(s)} />)}</View>}
    </Page>);
}
