import { Tabs } from 'expo-router';

import { useClientOnlyValue } from '@/components/useClientOnlyValue';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#1A1A2E',
        tabBarInactiveTintColor: '#888780',
        tabBarStyle: { backgroundColor: '#FFFFFF' },
        headerShown: useClientOnlyValue(false, false),
      }}
    >
      <Tabs.Screen
        name="catalogo"
        options={{
          title: 'Catálogo',
        }}
      />

      <Tabs.Screen
        name="monitoramento"
        options={{
          title: 'Monitoramento',
        }}
      />
      <Tabs.Screen name="busca" options={{ title: 'Buscar' }} />
      <Tabs.Screen name="notificacoes" options={{ title: 'Alertas' }} />
      <Tabs.Screen name="conta" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
