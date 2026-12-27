import { StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { fonts, uiColors } from './theme';

type BadgeProps = { label: string; tone?: 'accent' | 'lime' | 'success' | 'warning' | 'neutral' };

export function Badge({ label, tone = 'accent' }: BadgeProps) {
  return <AppText style={[styles.badge, styles[tone]]}>{label}</AppText>;
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 13, paddingHorizontal: 10, paddingVertical: 4, fontFamily: fonts.bold, fontSize: 12, lineHeight: 18 },
  accent: { backgroundColor: uiColors.accentSoft, color: uiColors.accent },
  lime: { backgroundColor: uiColors.lime, color: uiColors.ink },
  success: { backgroundColor: uiColors.successSoft, color: uiColors.success },
  warning: { backgroundColor: uiColors.warningSoft, color: uiColors.warning },
  neutral: { backgroundColor: uiColors.field, color: uiColors.muted },
});
