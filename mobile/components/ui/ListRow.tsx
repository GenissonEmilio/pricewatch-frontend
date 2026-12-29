import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { softShadow, uiColors } from './theme';

type ListRowProps = Omit<PressableProps, 'children' | 'style'> & { icon: IconName; title: string; subtitle?: string; danger?: boolean };

export function ListRow({ icon, title, subtitle, danger = false, ...props }: ListRowProps) {
  return <Pressable
    {...props}
    accessibilityRole="button"
    accessibilityLabel={title}
    accessibilityHint={subtitle}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
  >
    <View style={[styles.icon, danger && styles.dangerIcon]}>
      <Icon name={icon} color={danger ? uiColors.danger : uiColors.accent} size={22} />
    </View>
    <View style={styles.text}>
      <AppText variant="strong" color={danger ? uiColors.danger : uiColors.text}>{title}</AppText>
      {subtitle && <AppText variant="caption">{subtitle}</AppText>}
    </View>
    <Icon name="next" color={uiColors.muted} size={22} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, padding: 14, borderRadius: 22, backgroundColor: uiColors.surface, boxShadow: softShadow },
  pressed: { opacity: 0.8 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: uiColors.accentSoft },
  dangerIcon: { backgroundColor: uiColors.dangerSoft },
  text: { flex: 1 },
});
