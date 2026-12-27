import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AppButton } from './AppButton';
import { AppCard } from './AppCard';
import { Icon } from './Icon';
import { uiColors } from './theme';

type ScreenStateProps = {
  kind: 'loading' | 'error' | 'empty';
  title: string;
  message?: string;
  retryLabel?: string;
  onRetry?: () => void;
};

export function ScreenState({ kind, title, message, retryLabel = 'Tentar novamente', onRetry }: ScreenStateProps) {
  return <AppCard accessibilityRole={kind === 'error' ? 'alert' : undefined}>
    <View style={styles.content}>
      {kind === 'loading' && <ActivityIndicator color={uiColors.accent} accessibilityLabel="Carregando" />}
      {kind === 'error' && <Icon name="error" color={uiColors.danger} size={32} />}
      {kind === 'empty' && <Icon name="empty" color={uiColors.muted} size={32} />}
      <Text style={styles.title}>{title}</Text>
      {message && <Text style={styles.message}>{message}</Text>}
      {kind === 'error' && onRetry && <AppButton label={retryLabel} icon="refresh" onPress={onRetry} variant="secondary" />}
    </View>
  </AppCard>;
}

const styles = StyleSheet.create({
  content: { gap: 12, alignItems: 'center', paddingVertical: 12 },
  title: { color: uiColors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  message: { color: uiColors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
