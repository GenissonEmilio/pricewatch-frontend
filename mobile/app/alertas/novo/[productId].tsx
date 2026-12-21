import { useLocalSearchParams } from 'expo-router';

import { AlertEditor } from '@/features/alertas/AlertEditor';

export default function NewAlertScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  return <AlertEditor mode="create" id={productId} />;
}