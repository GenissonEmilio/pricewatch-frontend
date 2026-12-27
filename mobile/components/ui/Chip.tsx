import { Pressable, StyleSheet, Text } from 'react-native';

import { uiColors } from './theme';

type ChipProps = { label: string; selected: boolean; onPress: () => void; accessibilityLabel?: string };

export function Chip({ label, selected, onPress, accessibilityLabel = label }: ChipProps) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ selected }}
    onPress={onPress}
    style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
  >
    <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  chip: { minHeight: 48, justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: uiColors.border, backgroundColor: uiColors.surface, paddingHorizontal: 18 },
  selected: { backgroundColor: uiColors.primary, borderColor: uiColors.primary },
  pressed: { opacity: 0.8 },
  label: { color: uiColors.muted, fontSize: 14, fontWeight: '600' },
  selectedLabel: { color: uiColors.onDark },
});
