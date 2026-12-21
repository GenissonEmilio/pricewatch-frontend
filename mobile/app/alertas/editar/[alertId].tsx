import { useLocalSearchParams } from 'expo-router';

import { AlertEditor } from '@/features/alertas/AlertEditor';

export default function EditAlertScreen() {
  const { alertId } = useLocalSearchParams<{ alertId: string }>();
  return <AlertEditor mode="edit" id={alertId} />;
}