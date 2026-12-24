import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { uiColors } from './theme';

type AppFieldProps = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
};

export function AppField({ label, error, hint, editable = true, style, ...props }: AppFieldProps) {
  return <View style={styles.wrapper}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      {...props}
      accessibilityLabel={label}
      accessibilityHint={error || hint}
      accessibilityState={{ disabled: !editable }}
      editable={editable}
      placeholderTextColor={uiColors.muted}
      style={[styles.input, error && styles.inputError, !editable && styles.readOnly, style]}
    />
    {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrapper: { gap: 7 },
  label: { color: uiColors.text, fontSize: 14, fontWeight: '700' },
  input: { minHeight: 48, backgroundColor: uiColors.surface, color: uiColors.text, borderWidth: 1, borderColor: uiColors.border, borderRadius: 14, paddingHorizontal: 16, fontSize: 16 },
  inputError: { borderColor: uiColors.danger },
  readOnly: { opacity: 0.7 },
  hint: { color: uiColors.muted, fontSize: 13 },
  error: { color: uiColors.danger, fontSize: 13 },
});
