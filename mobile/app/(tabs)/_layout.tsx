import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, Icon, uiColors } from '@/components/ui';

type TabIconName = 'home' | 'monitoring' | 'notification';

function tabIcon(name: TabIconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View style={[styles.icon, focused && styles.focusedIcon]}>
        <Icon name={name} size={24} filled={focused} color={focused ? uiColors.accent : uiColors.muted} />
      </View>
    );
  };
}

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: uiColors.accent,
        tabBarInactiveTintColor: uiColors.muted,
        tabBarStyle: [styles.bar, { height: 74 + bottom }],
        tabBarIconStyle: styles.iconArea,
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen name="catalogo" options={{ title: 'Catálogo', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="monitoramento" options={{ title: 'Monitoramento', tabBarIcon: tabIcon('monitoring') }} />
      <Tabs.Screen name="notificacoes" options={{ title: 'Notificações', tabBarIcon: tabIcon('notification') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { paddingTop: 8, backgroundColor: uiColors.surface, borderTopWidth: 0, boxShadow: '0px -6px 24px rgba(23, 21, 46, 0.07)' },
  iconArea: { width: 64, height: 34 },
  icon: { width: 60, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  focusedIcon: { backgroundColor: uiColors.accentSoft },
  label: { fontFamily: fonts.bold, fontSize: 12, marginTop: 4 },
});
