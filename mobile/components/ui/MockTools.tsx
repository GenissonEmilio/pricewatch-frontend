import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { uiColors } from './theme';

// Controles de teste, agrupados no fim da tela. Só as telas em modo simulado mostram este bloco.
export function MockTools({ title = 'Modo simulado', children }: { title?: string; children?: ReactNode }) {
  return <View style={styles.box}>
    <AppText variant="caption" style={styles.title}>{title}</AppText>
    {children}
  </View>;
}

const styles = StyleSheet.create({
  box: { marginTop: 12, padding: 12, gap: 4, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: uiColors.line },
  title: { textAlign: 'center' },
});
