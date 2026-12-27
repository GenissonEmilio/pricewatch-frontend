import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { AppButton } from './AppButton';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { illustrations } from './illustrations';
import { uiColors } from './theme';

type ScreenStateProps = {
  kind: 'loading' | 'error' | 'empty';
  title: string;
  message?: string;
  illustration?: keyof typeof illustrations;
  retryLabel?: string;
  onRetry?: () => void;
};

export function ScreenState({ kind, title, message, illustration = 'bag', retryLabel = 'Tentar novamente', onRetry }: ScreenStateProps) {
  return <View style={styles.content} accessibilityRole={kind === 'error' ? 'alert' : undefined}>
    {kind === 'loading' && <ActivityIndicator color={uiColors.accent} size="large" accessibilityLabel="Carregando" />}
    {kind === 'error' && <View style={styles.errorIcon}><Icon name="error" color={uiColors.danger} size={30} /></View>}
    {kind === 'empty' && <Image source={illustrations[illustration]} style={styles.image} accessible={false} />}
    <AppText variant={kind === 'loading' ? 'caption' : 'heading'} style={styles.text}>{title}</AppText>
    {message && <AppText color={uiColors.muted} style={styles.text}>{message}</AppText>}
    {kind === 'error' && onRetry && <AppButton label={retryLabel} icon="refresh" size="small" variant="secondary" onPress={onRetry} style={styles.retry} />}
  </View>;
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 16 },
  image: { width: 150, height: 150, marginBottom: 6 },
  errorIcon: { width: 60, height: 60, borderRadius: 22, backgroundColor: uiColors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
  retry: { marginTop: 6 },
});
