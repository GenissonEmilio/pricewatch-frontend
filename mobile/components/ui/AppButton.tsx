import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { fonts, uiColors } from './theme';

type AppButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  icon?: IconName;
  loading?: boolean;
  size?: 'large' | 'small';
  variant?: 'primary' | 'secondary' | 'lime' | 'ghost' | 'danger';
};

const labelColors = {
  primary: uiColors.surface,
  secondary: uiColors.accent,
  lime: uiColors.ink,
  ghost: uiColors.muted,
  danger: uiColors.surface,
};

export function AppButton({ label, icon, loading = false, disabled = false, size = 'large', variant = 'primary', style, accessibilityState, accessibilityLabel, ...props }: AppButtonProps) {
  const unavailable = disabled || loading;
  const color = labelColors[variant];
  return <Pressable
    {...props}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ ...accessibilityState, disabled: unavailable, busy: loading }}
    disabled={unavailable}
    style={(state) => [styles.button, styles[size], styles[variant], unavailable && styles.disabled, state.pressed && !unavailable && styles.pressed, typeof style === 'function' ? style(state) : style]}
  >
    {loading && <ActivityIndicator color={color} accessibilityLabel="Carregando" />}
    {icon && !loading && <Icon name={icon} color={color} size={size === 'large' ? 22 : 18} />}
    <AppText style={[styles.label, size === 'small' && styles.smallLabel]} color={color}>{label}</AppText>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  large: { minHeight: 58, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 14 },
  small: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  primary: { backgroundColor: uiColors.accent },
  secondary: { backgroundColor: uiColors.accentSoft },
  lime: { backgroundColor: uiColors.lime },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: uiColors.danger },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  label: { fontFamily: fonts.bold, fontSize: 16, textAlign: 'center', flexShrink: 1 },
  smallLabel: { fontSize: 14 },
});
