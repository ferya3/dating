import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api, errorText } from '@/lib/api';
import { ask, Page, Row, State, tell } from '@/ui/kit';

export default function Blocked() {
  const q = useQuery({ queryKey: ['blocks'], queryFn: () => api<{ id: string; name: string }[]>('GET', '/blocks'), staleTime: 0 });
  const unblock = async (id: string, name: string) => {
    if (!await ask({ title: `${name} آزاد شود؟`, body: 'ممکن است دوباره همدیگر را در پیشنهادها ببینید. گفتگوی قبلی برنمی‌گردد.', yes: 'رفع مسدودی' })) return;
    try { await api('DELETE', `/blocks/${id}`); await q.refetch(); } catch (e) { await tell('انجام نشد', errorText(e)); }
  };
  return (
    <Page title="مسدودشده‌ها">
      {q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} />
        : !q.data.length ? <State icon="ban-outline" title="کسی را مسدود نکرده‌ای" /> : <View>{q.data.map((b) => <Row key={b.id} title={b.name} note="رفع مسدودی" onPress={() => unblock(b.id, b.name)} />)}</View>}
    </Page>);
}
