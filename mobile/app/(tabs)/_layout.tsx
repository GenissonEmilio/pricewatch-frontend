import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, uiColors } from '@/components/ui';

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: uiColors.accent,
        tabBarInactiveTintColor: uiColors.muted,
        tabBarStyle: { height: 64 + bottom, paddingTop: 4, backgroundColor: uiColors.surface, borderTopColor: uiColors.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="catalogo"
        options={{
          title: 'Catálogo',
          tabBarIcon: ({ color }) => <Icon name="catalog" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="monitoramento"
        options={{
          title: 'Monitoramento',
          tabBarIcon: ({ color }) => <Icon name="monitoring" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="notificacoes"
        options={{
          title: 'Notificações',
          tabBarIcon: ({ color }) => <Icon name="notification" color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}
