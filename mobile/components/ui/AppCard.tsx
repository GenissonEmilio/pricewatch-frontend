import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { softShadow, uiColors } from './theme';

type AppCardProps = ViewProps & { children: ReactNode };

export function AppCard({ children, style, ...props }: AppCardProps) {
  return <View {...props} style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: uiColors.surface, padding: 18, borderRadius: 24, boxShadow: softShadow },
});
