import { Redirect } from 'expo-router';
import { useMe, useSession } from '@/lib/session';

/** The address "/": sends a cold start to the right place. Later changes are handled by the guards in _layout. */
export default function Index() {
  const { signedIn, settingUp } = useSession();
  const { data: me } = useMe();
  return <Redirect href={!signedIn ? '/welcome' : me?.profile && !settingUp ? '/discover' : '/onboarding'} />;
}
