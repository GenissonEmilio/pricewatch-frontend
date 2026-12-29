import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Icon, type IconName } from './Icon';
import { softShadow, uiColors } from './theme';

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  label: string;
  variant?: 'light' | 'ink' | 'danger';
};

const iconColors = { light: uiColors.ink, ink: uiColors.surface, danger: uiColors.danger };

export function IconButton({ icon, label, variant = 'light', disabled = false, accessibilityState, ...props }: IconButtonProps) {
  return <Pressable
    {...props}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ ...accessibilityState, disabled: Boolean(disabled) }}
    disabled={disabled}
    style={({ pressed }) => [styles.button, styles[variant], disabled && styles.disabled, pressed && styles.pressed]}
  >
    <Icon name={icon} color={iconColors[variant]} size={22} />
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  light: { backgroundColor: uiColors.surface, boxShadow: softShadow },
  ink: { backgroundColor: uiColors.ink },
  danger: { backgroundColor: uiColors.dangerSoft },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
});
