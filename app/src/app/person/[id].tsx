import { router, useLocalSearchParams } from 'expo-router';
import { useNoCapture } from '@/lib/lock';
import { useMatches } from '@/lib/session';
import { Page, State } from '@/ui/kit';
import { PersonMenu } from '@/ui/people';
import { ProfileView } from '@/ui/profile';

/** `id` is the match id: only matched people can be opened this way. */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useNoCapture();
  const person = useMatches().data?.find((m) => m.id === id)?.person;
  return (
    <Page title={person?.name ?? 'پروفایل'} right={person && <PersonMenu person={person} matchId={id} onGone={() => router.replace('/chats')} />}>
      {person ? <ProfileView person={person} /> : <State icon="person-outline" title="این پروفایل دیگر در دسترس نیست" />}
    </Page>);
}
