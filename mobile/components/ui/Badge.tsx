import { StyleSheet, Text } from 'react-native';

import { uiColors } from './theme';

type BadgeProps = { label: string; tone?: 'accent' | 'success' | 'warning' | 'danger' | 'neutral' };

export function Badge({ label, tone = 'accent' }: BadgeProps) {
  return <Text style={[styles.badge, styles[tone]]}>{label}</Text>;
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, fontWeight: '700' },
  accent: { backgroundColor: uiColors.accentLight, color: uiColors.accent },
  success: { backgroundColor: uiColors.successLight, color: uiColors.success },
  warning: { backgroundColor: uiColors.warningLight, color: uiColors.warning },
  danger: { backgroundColor: uiColors.dangerLight, color: uiColors.danger },
  neutral: { backgroundColor: uiColors.background, color: uiColors.muted },
});
