import { Redirect } from 'expo-router';

import { isPushTestEnabled } from '@/features/push/native-push';

export default function Index() {
  return <Redirect href={isPushTestEnabled ? '/teste-push' : '/(tabs)/catalogo'} />;
}
