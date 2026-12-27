import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, ScreenHeader, uiColors } from '@/components/ui';

type AuthLayoutProps = {
  active: 'login' | 'cadastro';
  subtitle: string;
  onSwitch: () => void;
  children: ReactNode;
};

// Moldura comum de Entrar e Cadastrar: marca no topo e formulário na folha clara.
export function AuthLayout({ active, subtitle, onSwitch, children }: AuthLayoutProps) {
  return <View style={styles.screen}>
    <ScreenHeader title="PriceWatch" subtitle={subtitle} back actions={<View style={styles.logo}>
      <Icon name="monitoring" color={uiColors.onDark} size={30} />
    </View>} />
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheet}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.tabs}>
          <AuthTab label="Entrar" selected={active === 'login'} onPress={onSwitch} />
          <AuthTab label="Cadastrar" selected={active === 'cadastro'} onPress={onSwitch} />
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  </View>;
}

function AuthTab({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  // A opção atual é só texto; a outra é o botão que troca de tela.
  if (selected) return <View style={[styles.tab, styles.selectedTab]}><Text style={styles.selectedLabel}>{label}</Text></View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.tab}>
    <Text style={styles.tabLabel}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.primary },
  logo: { width: 52, height: 52, borderRadius: 16, backgroundColor: uiColors.accent, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, backgroundColor: uiColors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  content: { padding: 20, paddingTop: 28, paddingBottom: 32, gap: 20 },
  tabs: { flexDirection: 'row', backgroundColor: uiColors.surface, borderRadius: 14, borderWidth: 1, borderColor: uiColors.border, padding: 3 },
  tab: { flex: 1, minHeight: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  selectedTab: { backgroundColor: uiColors.primary },
  selectedLabel: { color: uiColors.onDark, fontSize: 15, fontWeight: '700' },
  tabLabel: { color: uiColors.muted, fontSize: 15, fontWeight: '600' },
});
