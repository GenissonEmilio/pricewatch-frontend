import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { uiColors } from './theme';

type AppCardProps = ViewProps & { children: ReactNode };

export function AppCard({ children, style, ...props }: AppCardProps) {
  return <View {...props} style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: uiColors.surface, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: uiColors.border },
});
