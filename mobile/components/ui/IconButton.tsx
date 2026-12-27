import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Icon, type IconName } from './Icon';
import { uiColors } from './theme';

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  label: string;
  variant?: 'onDark' | 'light' | 'danger';
};

const iconColors = { onDark: uiColors.onDark, light: uiColors.accent, danger: uiColors.danger };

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
  button: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  onDark: { backgroundColor: uiColors.surfaceOnDark, borderColor: uiColors.borderOnDark },
  light: { backgroundColor: uiColors.surface, borderColor: uiColors.border },
  danger: { backgroundColor: uiColors.dangerLight, borderColor: uiColors.dangerLight },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
