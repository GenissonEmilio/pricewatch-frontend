import { StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { fonts, uiColors } from './theme';

type LabeledValueProps = { label: string; value: string; color?: string };

// Rótulo e valor ficam no mesmo Text para o leitor de tela anunciar os dois juntos.
export function LabeledValue({ label, value, color = uiColors.text }: LabeledValueProps) {
  return <AppText variant="caption" style={styles.label}>
    {label}{'\n'}<AppText style={styles.value} color={color}>{value}</AppText>
  </AppText>;
}

const styles = StyleSheet.create({
  label: { flex: 1, lineHeight: 25 },
  value: { fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 25, letterSpacing: -0.4 },
});
