import { StyleSheet, Text, View } from 'react-native';

import { uiColors } from './theme';

type InfoBoxProps = { label: string; value: string; color?: string };

// Rótulo e valor ficam no mesmo Text para o leitor de tela anunciar os dois juntos.
export function InfoBox({ label, value, color = uiColors.text }: InfoBoxProps) {
  return <View style={styles.box}>
    <Text style={styles.label}>{label}{'\n'}<Text style={[styles.value, { color }]}>{value}</Text></Text>
  </View>;
}

const styles = StyleSheet.create({
  box: { flexGrow: 1, flexBasis: 130, backgroundColor: uiColors.background, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  label: { color: uiColors.muted, fontSize: 12, lineHeight: 22 },
  value: { fontSize: 16, fontWeight: '700' },
});
