import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

import { uiColors } from './theme';

type AppButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
};

export function AppButton({ label, loading = false, disabled = false, variant = 'primary', style, accessibilityState, accessibilityLabel, ...props }: AppButtonProps) {
  const unavailable = disabled || loading;
  return <Pressable
    {...props}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ ...accessibilityState, disabled: unavailable, busy: loading }}
    disabled={unavailable}
    style={(state) => [styles.button, styles[variant], unavailable && styles.disabled, state.pressed && !unavailable && styles.pressed, typeof style === 'function' ? style(state) : style]}
  >
    {loading && <ActivityIndicator color={variant === 'secondary' ? uiColors.accent : uiColors.surface} accessibilityLabel="Carregando" />}
    <Text style={[styles.label, variant === 'secondary' && styles.secondaryLabel]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  primary: { backgroundColor: uiColors.accent },
  secondary: { backgroundColor: uiColors.surface, borderColor: uiColors.accent, borderWidth: 1 },
  danger: { backgroundColor: uiColors.danger },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  label: { color: uiColors.surface, fontSize: 16, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  secondaryLabel: { color: uiColors.accent },
});
