import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { uiColors } from './theme';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/catalogo');
}

export function BackButton() {
  return <IconButton icon="back" label="Voltar à tela anterior" onPress={goBack} />;
}

type ScreenProps = { title: string; back?: boolean; actions?: ReactNode; children: ReactNode };

// Cabeçalho fixo e conteúdo rolável. Fora das abas, reserva a borda inferior do aparelho.
export function Screen({ title, back = false, actions, children }: ScreenProps) {
  return <SafeAreaView edges={back ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']} style={styles.screen}>
    <View style={styles.header}>
      {back && <BackButton />}
      <AppText accessibilityRole="header" variant={back ? 'heading' : 'display'} style={styles.title} maxFontSizeMultiplier={1.4}>{title}</AppText>
      {actions}
    </View>
    <KeyboardAvoidingView behavior="padding" style={styles.body}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 20, paddingVertical: 8, width: '100%', maxWidth: 680, alignSelf: 'center' },
  title: { flex: 1 },
  body: { flex: 1 },
  content: { padding: 20, paddingTop: 12, paddingBottom: 36, gap: 16, width: '100%', maxWidth: 680, alignSelf: 'center' },
});
