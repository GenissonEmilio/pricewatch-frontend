import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppText, BackButton, illustrations, uiColors } from '@/components/ui';

type AuthLayoutProps = {
  title: string;
  subtitle: string;
  question: string;
  switchLabel: string;
  onSwitch: () => void;
  children: ReactNode;
};

// Moldura comum de Entrar e Cadastrar. A pergunta no fim leva de uma tela à outra.
export function AuthLayout({ title, subtitle, question, switchLabel, onSwitch, children }: AuthLayoutProps) {
  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}><BackButton /></View>
    <KeyboardAvoidingView behavior="padding" style={styles.body}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Image source={illustrations.tag} style={styles.image} accessible={false} />
        <View style={styles.intro}>
          <AppText variant="display" accessibilityRole="header">{title}</AppText>
          <AppText color={uiColors.muted}>{subtitle}</AppText>
        </View>
        {/* No Android, collapsable={false} mantém a View que recebe e perde filhos durante o envio. */}
        <View collapsable={false} style={styles.form}>{children}</View>
        <View style={styles.switch}>
          <AppText color={uiColors.muted}>{question}</AppText>
          <AppButton label={switchLabel} size="small" variant="secondary" onPress={onSwitch} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  header: { paddingHorizontal: 20, paddingTop: 8, width: '100%', maxWidth: 520, alignSelf: 'center' },
  body: { flex: 1 },
  content: { flexGrow: 1, padding: 20, paddingTop: 0, paddingBottom: 32, gap: 22, width: '100%', maxWidth: 520, alignSelf: 'center' },
  image: { width: 132, height: 132, marginBottom: -10, marginLeft: -8 },
  intro: { gap: 4 },
  form: { gap: 12 },
  switch: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 },
});
