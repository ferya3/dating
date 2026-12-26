import { useQuery } from '@tanstack/react-query';
import { api, errorText } from '@/lib/api';
import type { Person } from '@/lib/types';
import { Notice, Page, State } from '@/ui/kit';
import { ProfileView } from '@/ui/profile';

export default function Preview() {
  const q = useQuery({ queryKey: ['preview'], queryFn: () => api<Person>('GET', '/me/preview'), staleTime: 0 });
  return (
    <Page title="پیش‌نمایش">
      {q.isPending ? <State busy /> : q.isError ? <State icon="cloud-offline-outline" title="بارگذاری نشد" note={errorText(q.error)} action={{ title: 'تلاش دوباره', onPress: () => q.refetch() }} /> : <>
        <Notice icon="eye-outline">کسی که هنوز با تو آشنا نشده، پروفایلت را همین‌طور می‌بیند. عکس‌های تأییدنشده این‌جا نیستند.</Notice><ProfileView person={q.data} /></>}
    </Page>);
}
