import { Pressable, StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { fonts, uiColors } from './theme';

type ChipProps = { label: string; selected: boolean; onPress: () => void; accessibilityLabel?: string; grow?: boolean };

export function Chip({ label, selected, onPress, accessibilityLabel = label, grow = false }: ChipProps) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ selected }}
    onPress={onPress}
    style={({ pressed }) => [styles.chip, grow && styles.grow, selected && styles.selected, pressed && styles.pressed]}
  >
    <AppText style={styles.label} color={selected ? uiColors.surface : uiColors.text}>{label}</AppText>
  </Pressable>;
}

const styles = StyleSheet.create({
  chip: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: uiColors.surface, paddingHorizontal: 20 },
  grow: { flex: 1, paddingHorizontal: 8 },
  selected: { backgroundColor: uiColors.ink },
  pressed: { opacity: 0.8 },
  label: { fontFamily: fonts.bold, fontSize: 14 },
});
