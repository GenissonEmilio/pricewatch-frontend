import { Tabs } from 'expo-router';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme].tint,
        headerShown: useClientOnlyValue(false, true),
      }}
    >
      <Tabs.Screen
        name="catalogo"
        options={{ title: 'Catálogo' }}
      />
      <Tabs.Screen
        name="monitoramento"
        options={{ title: 'Monitoramento' }}
      />
      <Tabs.Screen
        name="notificacoes"
        options={{ title: 'Notificações' }}
      />
    </Tabs>
  );
}