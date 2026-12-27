import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

import { Icon, type IconName } from './Icon';
import { uiColors } from './theme';

type AppButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  icon?: IconName;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'dangerLight';
};

const labelColors = {
  primary: uiColors.onDark,
  secondary: uiColors.accent,
  danger: uiColors.onDark,
  dangerLight: uiColors.danger,
};

export function AppButton({ label, icon, loading = false, disabled = false, variant = 'primary', style, accessibilityState, accessibilityLabel, ...props }: AppButtonProps) {
  const unavailable = disabled || loading;
  const color = labelColors[variant];
  return <Pressable
    {...props}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ ...accessibilityState, disabled: unavailable, busy: loading }}
    disabled={unavailable}
    style={(state) => [styles.button, styles[variant], unavailable && styles.disabled, state.pressed && !unavailable && styles.pressed, typeof style === 'function' ? style(state) : style]}
  >
    {loading && <ActivityIndicator color={color} accessibilityLabel="Carregando" />}
    {icon && !loading && <Icon name={icon} color={color} />}
    <Text style={[styles.label, { color }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 50, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderWidth: 1 },
  primary: { backgroundColor: uiColors.primary, borderColor: uiColors.primary },
  secondary: { backgroundColor: uiColors.surface, borderColor: uiColors.border },
  danger: { backgroundColor: uiColors.danger, borderColor: uiColors.danger },
  dangerLight: { backgroundColor: uiColors.dangerLight, borderColor: uiColors.dangerLight },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  label: { fontSize: 15, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
});
