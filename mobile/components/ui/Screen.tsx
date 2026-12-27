import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from './IconButton';
import { uiColors } from './theme';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  back?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/catalogo');
}

export function ScreenHeader({ title, subtitle, back = false, actions, children }: ScreenHeaderProps) {
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.header}>
    <View style={styles.headerContent}>
      <View style={styles.titleRow}>
        {back && <IconButton icon="back" label="Voltar à tela anterior" variant="onDark" onPress={goBack} />}
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.3}>{title}</Text>
          {subtitle && <Text style={styles.subtitle} maxFontSizeMultiplier={1.3}>{subtitle}</Text>}
        </View>
        {actions}
      </View>
      {children}
    </View>
  </SafeAreaView>;
}

type ScreenProps = ScreenHeaderProps & { headerContent?: ReactNode };

// Cabeçalho fixo e conteúdo rolável. Fora das abas, reserva a borda inferior do aparelho.
export function Screen({ headerContent, children, back, ...header }: ScreenProps) {
  return <View style={styles.screen}>
    <ScreenHeader back={back} {...header}>{headerContent}</ScreenHeader>
    <SafeAreaView edges={back ? ['bottom', 'left', 'right'] : ['left', 'right']} style={styles.body}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  header: { backgroundColor: uiColors.primary },
  headerContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  titles: { flex: 1, gap: 2 },
  title: { color: uiColors.onDark, fontSize: 22, fontWeight: '700' },
  subtitle: { color: uiColors.mutedOnDark, fontSize: 14 },
  body: { flex: 1 },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
});
